"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.provisionProject = provisionProject;
const aiRuntime_1 = require("./aiRuntime");
const javaRuntime_1 = require("./javaRuntime");
const vscode = __importStar(require("vscode"));
const workspaceFs_1 = require("./workspaceFs");
const jsoncDocument_1 = require("./jsoncDocument");
const render_1 = require("./render");
const gitRepository_1 = require("./gitRepository");
const quartoRuntime_1 = require("./quartoRuntime");
const projectStructure_1 = require("./projectStructure");
const pythonProviders_1 = require("./pythonProviders");
const tooling_1 = require("./tooling");
const projectEnvironments_1 = require("./projectEnvironments");
const provisioningPolicy_1 = require("./provisioningPolicy");
const vscodeExtensions_1 = require("./vscodeExtensions");
async function provisionProject(request, progress, output, token) {
    if (!vscode.workspace.isTrusted)
        throw new Error("Python Project Creator requires a trusted workspace.");
    if (request.options.localEnvironment === false) {
        if (token.isCancellationRequested)
            throw new vscode.CancellationError();
        if (!request.options.modules.some((module) => module.id === "databricks"))
            throw new Error("Workspace-only projects require Databricks.");
        const options = {
            ...request.options,
            actions: { ...request.options.actions, installPackages: false },
        };
        const git = options.actions.initializeGit
            ? await (0, gitRepository_1.ensureGitAvailable)(request.target, output, token)
            : undefined;
        report(progress, "Writing Databricks project files (no local Python installation)�", 50);
        const target = await request.writeFiles("", undefined, options);
        if (git)
            await (0, gitRepository_1.initializeGit)(target, git, output, token);
        await (0, projectStructure_1.updateProjectStructure)(target.projectUri, options);
        await (0, vscodeExtensions_1.offerRecommendedExtensionInstallation)(target, options, output, token);
        output.appendLine("Workspace-only: dependencies declared in pyproject.toml; no local or remote package installation performed.");
        return { target, git, packagesInstalled: false };
    }
    const activeModules = new Set(request.lifecycleModuleIds);
    const policy = (0, provisioningPolicy_1.buildProvisioningPolicy)(request.lifecycleModuleIds, request.options.actions, request.gitRepositoryExists ?? false);
    report(progress, "Resolving the selected Python interpreter…", 15);
    const runtime = await (0, pythonProviders_1.resolvePython)(request.options, request.pythonVersion, request.target, output, token);
    const manager = request.options.projectManager ?? "poetry";
    const options = {
        ...request.options,
        pythonExecutable: runtime.executable,
        pythonProvider: runtime.manager,
        projectManager: manager,
    };
    request = { ...request, options };
    report(progress, "Checking the selected project manager and system tools…", 15);
    const managerExecutable = await (0, tooling_1.ensureTool)(manager, request.target, output, token);
    options.projectManagerExecutable = managerExecutable;
    if (manager === "conda")
        options.condaExecutable = managerExecutable;
    options.javaHome = await (0, javaRuntime_1.ensureSparkRuntime)(options, request.target, output, token);
    await (0, aiRuntime_1.prepareAiRuntime)(options, request.target, runtime, output, token);
    let quarto = policy.configureQuarto && manager !== "conda"
        ? await (0, quartoRuntime_1.ensureQuartoAvailable)(request.target, runtime, output, token)
        : undefined;
    const git = policy.requireGitRuntime
        ? await (0, gitRepository_1.ensureGitAvailable)(request.target, output, token)
        : undefined;
    report(progress, "Writing project files…", 20);
    const target = await request.writeFiles(runtime.resolvedVersion, quarto, options);
    report(progress, manager === "uv"
        ? "Downloading packages and synchronising environment — transient network failures are retried automatically…"
        : "Synchronising project environment…", 25);
    await (0, projectEnvironments_1.createProjectEnvironment)(request.options, target, runtime, managerExecutable, output, token);
    if (manager === "conda" && policy.configureQuarto) {
        quarto = await (0, quartoRuntime_1.ensureQuartoAvailable)(target, runtime, output, token);
        if (quarto) {
            const settingsUri = vscode.Uri.joinPath(target.projectUri, ".vscode", "settings.json");
            const current = await (0, workspaceFs_1.readText)(settingsUri);
            const merged = (0, jsoncDocument_1.mergeJsoncDefaults)(current, (0, jsoncDocument_1.parseJsoncObject)((0, render_1.renderVscodeSettings)(target, request.options, quarto)));
            if (merged !== current)
                await (0, workspaceFs_1.writeText)(settingsUri, merged);
        }
    }
    if (git && request.options.actions.initializeGit) {
        report(progress, "Initializing Git repository…", 5);
        await (0, gitRepository_1.initializeGit)(target, git, output, token);
    }
    await runModuleLifecycleActions(request, target, activeModules, quarto, git, managerExecutable, progress, output, token);
    // Refresh after the project manager and Git have actually created their files.
    await (0, projectStructure_1.updateProjectStructure)(target.projectUri, request.options);
    report(progress, "Checking recommended VS Code extensions…", 10);
    await (0, vscodeExtensions_1.offerRecommendedExtensionInstallation)(target, request.options, output, token);
    report(progress, "Finishing…", 5);
    return {
        target,
        runtime,
        quarto,
        git,
        packagesInstalled: options.actions.installPackages,
    };
}
async function runModuleLifecycleActions(request, target, activeModules, quarto, git, managerExecutable, progress, output, token) {
    const installPackages = request.options.actions.installPackages;
    if (activeModules.has("pre-commit")) {
        if (git && installPackages) {
            report(progress, "Installing pre-commit hook…", 5);
            await (0, tooling_1.runProjectTool)(request.options.projectManager ?? "poetry", managerExecutable, target, ["pre-commit", "install"], output, token);
        }
        else {
            output.appendLine("pre-commit configuration was generated, but the Git hook was not " +
                "installed because Git or package installation was skipped.");
        }
    }
    if (activeModules.has("quarto")) {
        if (quarto && installPackages) {
            report(progress, "Checking Quarto and Jupyter integration…", 5);
            await (0, quartoRuntime_1.verifyQuartoIntegration)(target, quarto, output, token, request.options.projectManager ?? "poetry");
        }
        else if (!quarto) {
            output.appendLine("Quarto project files were added without installing the Quarto CLI.");
        }
        else {
            output.appendLine("Quarto-Jupyter verification was skipped because package " +
                "installation was disabled.");
        }
    }
}
function report(progress, message, increment) {
    progress.report({ message, increment });
}
//# sourceMappingURL=projectProvisioner.js.map