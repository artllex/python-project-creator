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
exports.addModuleCommand = addModuleCommand;
const presetPreferences_1 = require("./presetPreferences");
const vscode = __importStar(require("vscode"));
const commandUi_1 = require("./commandUi");
const moduleAdditionWizard_1 = require("./moduleAdditionWizard");
const moduleRepository_1 = require("./moduleRepository");
const projectProvisioner_1 = require("./projectProvisioner");
const projectUpdater_1 = require("./projectUpdater");
const templateRepository_1 = require("./templateRepository");
async function addModuleCommand(context, output, configureTemplate = false) {
    try {
        if (!vscode.workspace.isTrusted)
            throw new Error("Python Project Creator requires a trusted workspace.");
        const [templates, modules] = await Promise.all([
            (0, templateRepository_1.loadTemplates)(context.extensionUri),
            (0, moduleRepository_1.loadModules)(context.extensionUri),
        ]);
        const request = await (0, moduleAdditionWizard_1.runModuleAdditionWizard)(templates, modules, configureTemplate, (0, presetPreferences_1.readPresetPreferences)(context, vscode.workspace
            .getConfiguration("pythonProjectCreator")
            .get("rememberLastSelection", true)), context);
        if (!request) {
            return;
        }
        logRequest(output, request.manifest.projectName, request.addedModuleIds, {
            installPackages: request.options.actions.installPackages,
            initializeGit: request.options.actions.initializeGit,
        });
        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: `${configureTemplate ? "Updating template in" : "Adding modules to"} ${request.manifest.projectName}`,
            cancellable: true,
        }, async (progress, token) => {
            await (0, projectProvisioner_1.provisionProject)({
                target: request.target,
                options: request.options,
                pythonVersion: request.manifest.pythonResolved,
                lifecycleModuleIds: request.addedModuleIds,
                gitRepositoryExists: request.gitRepositoryExists,
                writeFiles: async (resolvedPythonVersion, quarto, resolvedOptions) => {
                    const normalizedManifest = {
                        ...request.manifest,
                        pythonResolved: resolvedPythonVersion,
                    };
                    await (0, projectUpdater_1.updateGeneratedProject)(request.target, normalizedManifest, resolvedOptions, request.addedModuleIds, quarto, request.gitRepositoryExists);
                    return request.target;
                },
            }, progress, output, token);
        });
        await vscode.window.showInformationMessage(configureTemplate
            ? `Template updated: ${request.options.template.label}. Existing dependencies and user files were preserved.`
            : `Added modules to ${request.manifest.projectName}: ` +
                `${request.addedModuleIds.join(", ")}.`);
    }
    catch (error) {
        await (0, commandUi_1.showCommandError)(output, "Could not add project modules", error);
    }
}
function logRequest(output, projectName, addedModuleIds, actions) {
    output.clear();
    output.appendLine("Python Project Creator — Add Modules");
    output.appendLine("====================================");
    output.appendLine(`Project: ${projectName}`);
    output.appendLine(`Adding: ${addedModuleIds.join(", ")}`);
    output.appendLine(`Install packages: ${actions.installPackages ? "yes" : "no"}`);
    output.appendLine(`Initialize Git: ${actions.initializeGit ? "yes" : "no"}`);
}
//# sourceMappingURL=addModuleCommand.js.map