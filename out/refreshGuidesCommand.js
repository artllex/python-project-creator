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
exports.refreshGuidesCommand = refreshGuidesCommand;
const templateSelection_1 = require("./templateSelection");
const platform_1 = require("./platform");
const vscode = __importStar(require("vscode"));
const commandUi_1 = require("./commandUi");
const moduleAdditionWizard_1 = require("./moduleAdditionWizard");
const projectAdoption_1 = require("./projectAdoption");
const projectDocumentation_1 = require("./projectDocumentation");
const filePlan_1 = require("./filePlan");
const moduleRepository_1 = require("./moduleRepository");
const templateRepository_1 = require("./templateRepository");
const moduleGraph_1 = require("./moduleGraph");
const workspaceFs_1 = require("./workspaceFs");
async function refreshGuidesCommand(context, output) {
    try {
        if (!vscode.workspace.isTrusted)
            throw new Error("Python Project Creator requires a trusted workspace.");
        const folder = await (0, moduleAdditionWizard_1.chooseWorkspaceFolder)();
        if (!folder)
            return;
        (0, platform_1.createProjectTarget)(folder.uri);
        if (!(await (0, workspaceFs_1.uriExists)(vscode.Uri.joinPath(folder.uri, ".python-project-creator.json"))))
            throw new Error("This folder has no creator manifest. Use Add Modules to adopt a compatible project first.");
        const [templates, modules] = await Promise.all([
            (0, templateRepository_1.loadTemplates)(context.extensionUri),
            (0, moduleRepository_1.loadModules)(context.extensionUri),
        ]);
        const manifest = await (0, projectAdoption_1.readOrAdoptManifest)(folder.uri, modules);
        if (!manifest)
            return;
        const template = templates.find((item) => item.id === manifest.templateId);
        if (!template)
            throw new Error(`Unknown template: ${manifest.templateId}`);
        const options = {
            parentUri: folder.uri,
            projectName: manifest.projectName,
            packageName: manifest.packageName,
            pythonVersion: manifest.pythonRequested,
            editor: manifest.editor,
            pythonExecutable: manifest.pythonExecutable,
            pythonProvider: manifest.pythonProvider,
            projectManager: manifest.projectManager,
            template: {
                ...(0, templateSelection_1.selectTemplateLibraries)(template, manifest.templateLibraries),
                additionalRequirements: manifest.additionalRequirements,
                ai: manifest.ai,
                presetVariantId: manifest.presetVariantId,
            },
            profile: manifest.profile,
            modules: (0, moduleGraph_1.resolveModuleDependencies)(manifest.modules, modules),
            actions: {
                initializeGit: false,
                installPackages: false,
                openInVscode: false,
            },
        };
        const io = new filePlan_1.ProjectFilePlan();
        const summary = await (0, projectDocumentation_1.updateProjectDocumentation)(folder.uri, options, (await (0, workspaceFs_1.uriExists)(vscode.Uri.joinPath(folder.uri, ".git"))) ||
            options.modules.some((module) => module.id === "pre-commit"), io);
        await io.apply();
        for (const name of summary.preserved)
            output.appendLine(`Preserved guide: docs/guides/${name}`);
        output.appendLine(`Refreshed project guides: ${folder.uri.fsPath}. Edited or unrecognized guides were preserved.`);
        await vscode.window.showInformationMessage("Project guides refreshed. Edited or unrecognized guides were preserved.");
    }
    catch (error) {
        await (0, commandUi_1.showCommandError)(output, "Could not refresh project guides", error);
    }
}
//# sourceMappingURL=refreshGuidesCommand.js.map