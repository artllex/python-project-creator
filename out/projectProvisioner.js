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
const vscode = __importStar(require("vscode"));
const gitRepository_1 = require("./gitRepository");
const moduleLifecycle_1 = require("./moduleLifecycle");
const poetryEnvironment_1 = require("./poetryEnvironment");
const quartoRuntime_1 = require("./quartoRuntime");
const projectStructure_1 = require("./projectStructure");
const uvProjectEnvironment_1 = require("./uvProjectEnvironment");
const uvRuntime_1 = require("./uvRuntime");
const provisioningPolicy_1 = require("./provisioningPolicy");
const vscodeExtensions_1 = require("./vscodeExtensions");
async function provisionProject(request, progress, output, token) {
    if (!vscode.workspace.isTrusted)
        throw new Error("Python Project Creator requires a trusted workspace.");
    const activeModules = new Set(request.lifecycleModuleIds);
    const policy = (0, provisioningPolicy_1.buildProvisioningPolicy)(request.lifecycleModuleIds, request.options.actions, request.gitRepositoryExists ?? false);
    report(progress, "Resolving Python with uv…", 15);
    const runtime = await (0, uvRuntime_1.preparePythonRuntime)(request.pythonVersion, request.target, output, token);
    report(progress, "Checking Poetry and optional system tools…", 15);
    const poetryExecutable = request.options.projectManager === "uv" ? runtime.uvExecutable : await (0, poetryEnvironment_1.ensurePoetryAvailable)(request.target, runtime, output, token);
    const quarto = policy.configureQuarto
        ? await (0, quartoRuntime_1.ensureQuartoAvailable)(request.target, runtime, output, token)
        : undefined;
    const git = policy.requireGitRuntime
        ? await (0, gitRepository_1.ensureGitAvailable)(request.target, output, token)
        : undefined;
    report(progress, "Writing project files…", 20);
    const target = await request.writeFiles(runtime.resolvedVersion, quarto);
    report(progress, "Synchronising project environment…", 25);
    if (request.options.projectManager === "uv") {
        await (0, uvProjectEnvironment_1.createUvProjectEnvironment)(request.options, target, runtime, output, token);
    }
    else
        await (0, poetryEnvironment_1.createPoetryEnvironment)(request.options, target, runtime, poetryExecutable, output, token);
    if (git && request.options.actions.initializeGit) {
        report(progress, "Initializing Git repository…", 5);
        await (0, gitRepository_1.initializeGit)(target, git, output, token);
    }
    await runModuleLifecycleActions(request, target, activeModules, quarto, git, poetryExecutable, progress, output, token);
    // Refresh after Poetry and Git have actually created their files.
    await (0, projectStructure_1.updateProjectStructure)(target.projectUri, request.options);
    report(progress, "Checking recommended VS Code extensions…", 10);
    await (0, vscodeExtensions_1.offerRecommendedExtensionInstallation)(target, request.options, output, token);
    report(progress, "Finishing…", 5);
    return { target, runtime, quarto, git };
}
async function runModuleLifecycleActions(request, target, activeModules, quarto, git, poetryExecutable, progress, output, token) {
    const installPackages = request.options.actions.installPackages;
    if (activeModules.has("pre-commit")) {
        if (git && installPackages) {
            report(progress, "Installing pre-commit hook…", 5);
            await (0, moduleLifecycle_1.installPreCommitHook)(target, poetryExecutable, output, token);
        }
        else {
            output.appendLine("pre-commit configuration was generated, but the Git hook was not " +
                "installed because Git or package installation was skipped.");
        }
    }
    if (activeModules.has("quarto")) {
        if (quarto && installPackages) {
            report(progress, "Checking Quarto and Jupyter integration…", 5);
            await (0, quartoRuntime_1.verifyQuartoIntegration)(target, quarto, output, token);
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