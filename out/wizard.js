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
exports.runProjectWizard = runProjectWizard;
exports.suggestProjectName = suggestProjectName;
const localEnvironmentWizard_1 = require("./localEnvironmentWizard");
const moduleSections_1 = require("./moduleSections");
const presetPreferences_1 = require("./presetPreferences");
const presetStore_1 = require("./presetStore");
const wizardNavigation_1 = require("./wizardNavigation");
const wizardNavigation_2 = require("./wizardNavigation");
const capabilityPicker_1 = require("./capabilityPicker");
const templateSelection_1 = require("./templateSelection");
const editorWizard_1 = require("./editorWizard");
const databricksWizard_1 = require("./databricksWizard");
const pythonProviders_1 = require("./pythonProviders");
const platform_1 = require("./platform");
const vscode = __importStar(require("vscode"));
const moduleGraph_1 = require("./moduleGraph");
const naming_1 = require("./naming");
const LAST_SELECTIONS_KEY = "pythonProjectCreator.lastSelections";
async function runProjectWizard(context, templates, modules) {
    return (0, wizardNavigation_1.withNavigation)(() => runProjectWizardBody(context, templates, modules));
}
async function runProjectWizardBody(context, templates, modules) {
    (0, wizardNavigation_1.setChoiceMemory)();
    const configuration = vscode.workspace.getConfiguration("pythonProjectCreator");
    const rememberLastSelection = configuration.get("rememberLastSelection", true);
    const configuredPythonVersion = configuration.get("defaultPythonVersion", "3.11");
    const last = rememberLastSelection
        ? context.globalState.get(LAST_SELECTIONS_KEY, {})
        : {};
    const parentUri = await chooseParentFolder(last.parentPath);
    if (!parentUri) {
        return undefined;
    }
    const preferences = (0, presetPreferences_1.readPresetPreferences)(context, rememberLastSelection);
    const storage = new presetStore_1.PresetStore(context, rememberLastSelection);
    preferences.storage = storage;
    const template = await (0, templateSelection_1.chooseTemplateWithLibraries)(templates, preferences.state.lastFamily ?? last.templateId, undefined, [], undefined, preferences);
    if (!template) {
        return undefined;
    }
    const capabilityIds = await (0, capabilityPicker_1.chooseCapabilities)(modules, template.defaultCapabilityIds ?? []);
    if (!capabilityIds) {
        return undefined;
    }
    const suggestedDevelopment = (template.defaultCapabilityIds ?? []).filter((id) => moduleSections_1.extraDevelopmentIds.includes(id));
    const profile = "custom";
    const target = (0, platform_1.createProjectTarget)(parentUri);
    const source = await (0, localEnvironmentWizard_1.chooseExecutionSource)(target, template.compatibilityNote
        ? template.recommendedPython
        : (configuredPythonVersion ?? template.recommendedPython));
    if (!source)
        return undefined;
    const environment = source.environment;
    if (source.sparkConnect)
        capabilityIds.push("spark-connect");
    if (environment === "databricks")
        capabilityIds.push("databricks");
    let infrastructureIds = [];
    const localEnvironment = environment !== "databricks";
    const selectedPython = source.python ??
        (environment === "databricks"
            ? { provider: "uv", executable: undefined }
            : undefined);
    if (!selectedPython)
        return undefined;
    let projectManager = "uv";
    let pythonProvider = selectedPython.provider;
    let pythonExecutable = selectedPython.executable;
    let pythonVersion = source.pythonVersion ??
        (!localEnvironment ? template.recommendedPython : undefined);
    if (pythonProvider === "existing") {
        const channel = vscode.window.createOutputChannel("Python Project Creator: Interpreter");
        context.subscriptions.push(channel);
        pythonVersion = await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: "Reading selected Python version",
            cancellable: true,
        }, async (_progress, token) => {
            const info = await (0, pythonProviders_1.inspectInterpreter)(pythonExecutable, undefined, (0, platform_1.createProjectTarget)(parentUri), channel, token);
            pythonExecutable = info.executable;
            return info.version;
        });
    }
    if (!pythonVersion)
        return undefined;
    if (localEnvironment &&
        template.compatibilityNote &&
        (0, naming_1.pythonMinor)(pythonVersion) !== (0, naming_1.pythonMinor)(template.recommendedPython)) {
        const decision = await vscode.window.showWarningMessage(template.compatibilityNote, { modal: true }, "Continue", ...(pythonProvider === "existing" ? [] : ["Use recommended version"]));
        if (decision === "Use recommended version") {
            pythonVersion = template.recommendedPython;
        }
        else if (decision !== "Continue") {
            return undefined;
        }
    }
    if (localEnvironment) {
        const config = await (0, localEnvironmentWizard_1.chooseLocalConfiguration)(pythonProvider, pythonVersion, modules, [], pythonVersion);
        if (!config)
            return undefined;
        projectManager = config.projectManager;
        infrastructureIds = config.infrastructure;
    }
    if (pythonProvider === "conda")
        projectManager = "conda";
    if (projectManager === "conda" && pythonProvider !== "conda") {
        const choice = await vscode.window.showWarningMessage("Conda must manage both Python and the project environment. Use Conda for both?", { modal: true }, "Use Conda for both");
        if (choice !== "Use Conda for both")
            return undefined;
        pythonProvider = "conda";
        pythonExecutable = undefined;
    }
    const presetOnly = !!template.userPresetId && !storage.contains(template.userPresetId);
    const setup = await (0, editorWizard_1.chooseProjectSetup)(last, {
        step: localEnvironment ? 8 : 6,
        development: modules
            .filter((module) => module.category === "development")
            .sort((a, b) => [
            "ruff",
            "pytest",
            "mypy",
            "pydantic",
            "pydantic-settings",
            "pre-commit",
            "github-actions",
            "package-build",
            "package-publish",
        ].indexOf(a.id) -
            [
                "ruff",
                "pytest",
                "mypy",
                "pydantic",
                "pydantic-settings",
                "pre-commit",
                "github-actions",
                "package-build",
                "package-publish",
            ].indexOf(b.id)),
        developmentDefaults: [
            "ruff",
            "pytest",
            "pre-commit",
            ...suggestedDevelopment,
        ],
        presetOnly,
        remoteOnly: !localEnvironment,
        suggestedName: presetOnly
            ? template.label
            : await suggestProjectName(parentUri, template.id),
        validate: presetOnly
            ? (value) => !value.trim()
                ? "Enter a preset name"
                : value.trim().length > 80
                    ? "Use at most 80 characters"
                    : storage.hasLabel(value) ||
                        templates.some((item) => item.label.toLocaleLowerCase() ===
                            value.trim().toLocaleLowerCase())
                        ? "A preset with this name already exists"
                        : undefined
            : naming_1.validateProjectName,
    });
    if (!setup?.projectName)
        return undefined;
    let developmentIds = setup.developmentIds ?? [
        "ruff",
        "pytest",
        "pre-commit",
        ...suggestedDevelopment,
    ];
    const selectedModules = (0, moduleGraph_1.resolveModuleDependencies)([
        ...capabilityIds,
        ...developmentIds,
        ...infrastructureIds,
        ...(template.defaultCapabilityIds ?? []).filter((id) => moduleSections_1.aiFrameworkIds.includes(id)),
    ], modules);
    if (presetOnly) {
        await storage.finalize({ ...template, label: setup.projectName }, (0, wizardNavigation_1.choiceValues)());
        await preferences.save?.(template.userPresetId);
        void vscode.window.showInformationMessage(`Preset "${setup.projectName}" saved. No project was created.`);
        (0, wizardNavigation_1.returnToPresets)();
    }
    if (!setup.actions.initializeGit) {
        const index = selectedModules.findIndex((module) => module.id === "github-actions");
        if (index >= 0)
            selectedModules.splice(index, 1);
        developmentIds = developmentIds.filter((id) => id !== "github-actions");
        await (0, wizardNavigation_1.saveChoice)("Python Project Creator — Step 5: Development tooling — Tools", developmentIds);
    }
    const actions = await ensureModuleActionRequirements(setup.actions, selectedModules);
    if (!actions) {
        return undefined;
    }
    if (!localEnvironment)
        actions.installPackages = false;
    const editor = { ...setup.editor };
    const normalizedProjectName = setup.projectName;
    const databricks = capabilityIds.includes("databricks")
        ? await (0, databricksWizard_1.chooseDatabricksOptions)(normalizedProjectName, true, false, context)
        : undefined;
    if (capabilityIds.includes("databricks") && !databricks)
        return undefined;
    const options = {
        localEnvironment,
        editor,
        databricks,
        projectManager: projectManager,
        pythonProvider: pythonProvider,
        pythonExecutable: pythonExecutable,
        parentUri,
        projectName: normalizedProjectName,
        packageName: (0, naming_1.toPackageName)(normalizedProjectName),
        pythonVersion,
        template,
        profile,
        modules: selectedModules,
        actions,
    };
    if (template.userPresetId)
        await preferences.save?.(template.userPresetId);
    if (rememberLastSelection) {
        await context.globalState.update(LAST_SELECTIONS_KEY, {
            projectManager: projectManager,
            pythonProvider: pythonProvider,
            parentPath: parentUri.fsPath,
            templateId: template.userPresetId ?? template.id,
            pythonVersion,
            profile,
            customDevelopmentModuleIds: profile === "custom" ? developmentIds : last.customDevelopmentModuleIds,
            initializeGit: actions.initializeGit,
            installPackages: actions.installPackages,
            openInVscode: actions.openInVscode,
        });
    }
    return options;
}
async function chooseParentFolder(lastParentPath) {
    const selected = await (0, wizardNavigation_2.openDialog)({
        canSelectFiles: false,
        canSelectFolders: true,
        canSelectMany: false,
        defaultUri: lastParentPath ? vscode.Uri.file(lastParentPath) : undefined,
        openLabel: "Select parent folder",
        title: "Python Project Creator — Step 1: Project location",
    });
    return selected?.[0];
}
async function ensureModuleActionRequirements(actions, modules) {
    const preCommitSelected = modules.some((module) => module.id === "pre-commit");
    if (!preCommitSelected || actions.initializeGit) {
        return actions;
    }
    const decision = await vscode.window.showWarningMessage("The selected development tooling includes pre-commit, but Git " +
        "initialisation was not selected. The configuration can still be " +
        "created, but the hook cannot be installed.", { modal: true }, "Enable Git", "Continue without hook");
    if (decision === "Enable Git") {
        return { ...actions, initializeGit: true };
    }
    if (decision === "Continue without hook") {
        return actions;
    }
    return undefined;
}
async function suggestProjectName(parent, templateId) {
    const prefix = "python-project-" + templateId + "-";
    let max = 0;
    for (const [name] of await vscode.workspace.fs.readDirectory(parent)) {
        if (name.startsWith(prefix) && /^\d+$/.test(name.slice(prefix.length))) {
            const number = Number(name.slice(prefix.length));
            if (Number.isSafeInteger(number))
                max = Math.max(max, number);
        }
    }
    if (!Number.isSafeInteger(max + 1))
        throw new Error("Project sequence limit reached.");
    return prefix + String(max + 1).padStart(2, "0");
}
//# sourceMappingURL=wizard.js.map