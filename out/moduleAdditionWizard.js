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
exports.runModuleAdditionWizard = runModuleAdditionWizard;
exports.chooseWorkspaceFolder = chooseWorkspaceFolder;
const moduleSections_1 = require("./moduleSections");
const workEnvironmentWizard_1 = require("./workEnvironmentWizard");
const wizardNavigation_1 = require("./wizardNavigation");
const wizardNavigation_2 = require("./wizardNavigation");
const capabilityPicker_1 = require("./capabilityPicker");
const templateSelection_1 = require("./templateSelection");
const naming_1 = require("./naming");
const databricksWizard_1 = require("./databricksWizard");
const vscode = __importStar(require("vscode"));
const moduleGraph_1 = require("./moduleGraph");
const platform_1 = require("./platform");
const projectAdoption_1 = require("./projectAdoption");
const workspaceFs_1 = require("./workspaceFs");
async function runModuleAdditionWizard(templates, allModules, configureTemplate = false, preferences, context) {
    return (0, wizardNavigation_1.withNavigation)(() => runModuleAdditionWizardBody(templates, allModules, configureTemplate, preferences, context));
}
async function runModuleAdditionWizardBody(templates, allModules, configureTemplate = false, preferences, context) {
    const workspaceFolder = await chooseWorkspaceFolder();
    if (!workspaceFolder) {
        return undefined;
    }
    const manifest = await (0, projectAdoption_1.readOrAdoptManifest)(workspaceFolder.uri, allModules);
    if (!manifest) {
        return undefined;
    }
    let template = templates.find((candidate) => candidate.id === manifest.templateId);
    if (!template) {
        throw new Error(`Template '${manifest.templateId}' from the project manifest is not available.`);
    }
    template = {
        ...(0, templateSelection_1.selectTemplateLibraries)(template, manifest.templateLibraries),
        additionalRequirements: manifest.additionalRequirements,
        ai: manifest.ai,
        presetVariantId: manifest.presetVariantId,
    };
    let capabilityIds = [];
    let generateExample = false;
    if (configureTemplate) {
        const picked = await (0, templateSelection_1.chooseTemplateWithLibraries)(templates, manifest.templateId, manifest.templateLibraries, manifest.additionalRequirements, manifest.ai, preferences, manifest.presetVariantId);
        if (!picked)
            return undefined;
        template = picked;
        const capabilities = await (0, capabilityPicker_1.chooseCapabilities)(allModules, [
            ...manifest.modules.filter((id) => allModules.find((module) => module.id === id)?.category ===
                "capability"),
            ...(template.defaultCapabilityIds ?? []),
        ]);
        if (!capabilities)
            return undefined;
        const environment = await (0, workEnvironmentWizard_1.chooseWorkEnvironment)(manifest.modules.includes("databricks"));
        if (!environment)
            return undefined;
        const infrastructure = await (0, workEnvironmentWizard_1.chooseInfrastructure)(environment, allModules, manifest.modules, capabilities.includes("quarto"));
        if (!infrastructure)
            return undefined;
        capabilityIds = [
            ...capabilities,
            ...infrastructure,
            ...(template.defaultCapabilityIds ?? []).filter((id) => moduleSections_1.aiFrameworkIds.includes(id)),
            ...(environment === "databricks" ? ["databricks"] : []),
        ];
        if (template.compatibilityNote &&
            (0, naming_1.pythonMinor)(manifest.pythonResolved) !==
                (0, naming_1.pythonMinor)(template.recommendedPython)) {
            const answer = await vscode.window.showWarningMessage(`${template.compatibilityNote} Existing Python ${manifest.pythonResolved} will be preserved. Continue only with a compatible library selection.`, { modal: true }, "Continue");
            if (answer !== "Continue")
                return undefined;
        }
        const example = await (0, wizardNavigation_2.quickPick)([
            { label: "No example", value: false },
            { label: "Generate a short template example", value: true },
        ], { title: "Template example", ignoreFocusOut: true });
        if (!example)
            return undefined;
        generateExample = example.value;
    }
    const installedIds = new Set(manifest.modules);
    const available = allModules
        .filter((module) => !installedIds.has(module.id) &&
        !(module.id === "pyspark-local" && installedIds.has("spark-connect")) &&
        !(module.id === "spark-connect" && installedIds.has("pyspark-local")))
        .sort(compareModules);
    if (!configureTemplate && available.length === 0) {
        await vscode.window.showInformationMessage("All available Python Project Creator modules are already present.");
        return undefined;
    }
    const selected = configureTemplate ? [] : await chooseModules(available);
    if (!selected || (!configureTemplate && selected.length === 0)) {
        return undefined;
    }
    const resolvedModules = (0, moduleGraph_1.resolveModuleDependencies)([
        ...manifest.modules,
        ...selected.map((module) => module.id),
        ...capabilityIds,
        ...(!configureTemplate ? (template.defaultCapabilityIds ?? []) : []),
    ], allModules);
    const addedModuleIds = (0, moduleGraph_1.newlyAddedModuleIds)(manifest.modules, resolvedModules);
    const databricks = addedModuleIds.includes("databricks")
        ? await (0, databricksWizard_1.chooseDatabricksOptions)(manifest.projectName, false, await (0, workspaceFs_1.uriExists)(vscode.Uri.joinPath(workspaceFolder.uri, "databricks.yml")), context)
        : undefined;
    if (addedModuleIds.includes("databricks") && !databricks)
        return undefined;
    const gitRepositoryExists = await (0, workspaceFs_1.uriExists)(vscode.Uri.joinPath(workspaceFolder.uri, ".git"));
    const initializeGit = await chooseGitAction(addedModuleIds.includes("pre-commit"), gitRepositoryExists);
    if (initializeGit === undefined) {
        return undefined;
    }
    const installPackages = manifest.localEnvironment === false
        ? false
        : await choosePackageInstall(manifest.projectName, addedModuleIds.length, configureTemplate);
    if (installPackages === undefined) {
        return undefined;
    }
    return {
        workspaceFolder,
        target: (0, platform_1.createProjectTarget)(workspaceFolder.uri),
        manifest,
        addedModuleIds,
        gitRepositoryExists,
        options: {
            localEnvironment: manifest.localEnvironment,
            templateUpdate: configureTemplate,
            databricks,
            projectManager: manifest.projectManager ?? "poetry",
            pythonProvider: manifest.pythonProvider ?? "uv",
            editor: manifest.editor,
            pythonExecutable: manifest.pythonExecutable,
            parentUri: workspaceFolder.uri,
            projectName: manifest.projectName,
            packageName: manifest.packageName,
            pythonVersion: manifest.pythonRequested,
            template,
            profile: "custom",
            modules: resolvedModules,
            actions: {
                generateExample,
                initializeGit,
                installPackages,
                openInVscode: false,
            },
        },
    };
}
async function chooseWorkspaceFolder() {
    const folders = vscode.workspace.workspaceFolders ?? [];
    if (folders.length === 0) {
        await vscode.window.showErrorMessage("Open a Python project before adding modules.");
        return undefined;
    }
    if (folders.length === 1) {
        return folders[0];
    }
    const selected = await (0, wizardNavigation_2.quickPick)(folders.map((folder) => ({
        label: folder.name,
        description: folder.uri.fsPath,
        folder,
    })), {
        title: "Python Project Creator: Select project",
        placeHolder: "Select the workspace folder to update",
    });
    return selected?.folder;
}
async function chooseModules(available) {
    const items = available.map((module) => ({
        label: module.label,
        description: moduleSections_1.infrastructureIds.includes(module.id) || module.id === "databricks"
            ? "Execution infrastructure"
            : module.category === "capability"
                ? "Project capability"
                : "Development tooling",
        detail: module.description +
            (module.requiresModules.length
                ? ` Requires: ${module.requiresModules.join(", ")}.`
                : ""),
        module,
    }));
    const selected = await (0, wizardNavigation_2.quickPick)(items, {
        title: "Python Project Creator: Add Modules to Current Project",
        placeHolder: "Select one or more capabilities or development tools",
        canPickMany: true,
        ignoreFocusOut: true,
    });
    return selected?.map((item) => item.module);
}
async function chooseGitAction(addingPreCommit, gitRepositoryExists) {
    if (!addingPreCommit || gitRepositoryExists) {
        return false;
    }
    const choice = await vscode.window.showWarningMessage("pre-commit is being added, but this project is not a Git repository. " +
        "Initialise Git so the hook can be installed?", { modal: true }, "Initialize Git", "Add without hook");
    if (!choice) {
        return undefined;
    }
    return choice === "Initialize Git";
}
async function choosePackageInstall(projectName, moduleCount, configureTemplate = false) {
    const choice = await vscode.window.showInformationMessage(configureTemplate
        ? `Update the template in ${projectName}? Selected libraries will be added; existing dependencies, code, Python and manager will be preserved. Unchecking a library does not uninstall it from an existing project.`
        : `Add ${moduleCount} module(s) to ${projectName}?`, { modal: true }, "Add and install packages", "Add without package install");
    if (!choice) {
        return undefined;
    }
    return choice === "Add and install packages";
}
function compareModules(left, right) {
    if (left.category !== right.category) {
        return left.category === "capability" ? -1 : 1;
    }
    return left.label.localeCompare(right.label);
}
//# sourceMappingURL=moduleAdditionWizard.js.map