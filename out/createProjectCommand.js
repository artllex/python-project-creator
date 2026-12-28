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
exports.createProjectCommand = createProjectCommand;
const projectCreatedNotice_1 = require("./projectCreatedNotice");
const vscode = __importStar(require("vscode"));
const commandUi_1 = require("./commandUi");
const moduleGraph_1 = require("./moduleGraph");
const moduleRepository_1 = require("./moduleRepository");
const platform_1 = require("./platform");
const projectFiles_1 = require("./projectFiles");
const projectProvisioner_1 = require("./projectProvisioner");
const templateRepository_1 = require("./templateRepository");
const wizard_1 = require("./wizard");
async function createProjectCommand(context, output) {
    try {
        if (!vscode.workspace.isTrusted)
            throw new Error("Python Project Creator requires a trusted workspace.");
        const [templates, modules] = await Promise.all([
            (0, templateRepository_1.loadTemplates)(context.extensionUri),
            (0, moduleRepository_1.loadModules)(context.extensionUri),
        ]);
        const options = await (0, wizard_1.runProjectWizard)(context, templates, modules);
        if (!options) {
            return;
        }
        logCreationRequest(output, options);
        const plannedTarget = (0, projectFiles_1.getPlannedProjectTarget)(options);
        await (0, projectFiles_1.assertProjectTargetAvailable)(plannedTarget);
        const result = await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: `Creating ${options.projectName}`,
            cancellable: true,
        }, async (progress, token) => (0, projectProvisioner_1.provisionProject)({
            target: plannedTarget,
            options,
            pythonVersion: options.pythonVersion,
            lifecycleModuleIds: (0, moduleGraph_1.moduleIds)(options.modules),
            writeFiles: (resolvedPythonVersion, quarto, resolvedOptions) => (0, projectFiles_1.createProjectFiles)(resolvedOptions, resolvedPythonVersion, quarto),
        }, progress, output, token));
        const summary = creationSummary(options, result);
        output.appendLine(summary);
        if (options.actions.openInVscode) {
            await openProject(result.target, output, context, summary);
            void vscode.window.showInformationMessage(summary);
            return;
        }
        const selection = await vscode.window.showInformationMessage(summary, "Open project");
        if (selection === "Open project") {
            await openProject(result.target, output, context, summary);
        }
    }
    catch (error) {
        await (0, commandUi_1.showCommandError)(output, "Python Project Creator failed", error);
    }
}
function logCreationRequest(output, options) {
    output.clear();
    output.appendLine("Python Project Creator");
    output.appendLine("======================");
    output.appendLine(`Project: ${options.projectName}`);
    output.appendLine(`Template: ${options.template.label}`);
    output.appendLine(`Profile: ${options.profile}`);
    output.appendLine(`Modules: ${options.modules.map((module) => module.id).join(", ") || "none"}`);
    output.appendLine(`Python request: ${options.pythonVersion}`);
    output.appendLine(`Parent: ${options.parentUri.fsPath}`);
    output.appendLine(`Actions: install=${options.actions.installPackages}, ` +
        `git=${options.actions.initializeGit}, ` +
        `open=${options.actions.openInVscode}`);
}
function creationSummary(options, result) {
    if (options.localEnvironment === false)
        return `Created ${options.projectName}: Databricks workspace project, no local Python environment${result.git ? ", Git initialized" : ""}.`;
    const installSummary = result.packagesInstalled
        ? "packages installed"
        : "environment created; package installation skipped";
    const gitSummary = result.git
        ? ", Git initialized"
        : options.actions.initializeGit
            ? ", Git skipped"
            : "";
    const quartoSummary = (0, moduleGraph_1.hasModule)(options.modules, "quarto")
        ? result.quarto
            ? `, Quarto ${result.quarto.version} configured`
            : ", Quarto files added without CLI installation"
        : "";
    return (`Created ${options.projectName} with Python ` +
        `${result.runtime.resolvedVersion}: ${installSummary}` +
        `${gitSummary}${quartoSummary}.`);
}
async function openProject(target, output, context, summary) {
    const workspaceUri = (0, platform_1.toVscodeWorkspaceUri)(target);
    try {
        await (0, projectCreatedNotice_1.queueProjectCreatedNotice)(context, workspaceUri, summary);
    }
    catch (error) {
        output.appendLine(`Could not queue the new-window success notification: ${String(error)}`);
    }
    output.appendLine(`Opening project in VS Code: ${workspaceUri.toString()}`);
    await vscode.commands.executeCommand("vscode.openFolder", workspaceUri, {
        forceNewWindow: true,
    });
    output.appendLine("VS Code open-folder command completed.");
}
//# sourceMappingURL=createProjectCommand.js.map