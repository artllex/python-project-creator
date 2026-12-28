import {
  chooseExecutionSource,
  chooseLocalConfiguration,
} from "./localEnvironmentWizard";
import { extraDevelopmentIds, aiFrameworkIds } from "./moduleSections";
import { readPresetPreferences } from "./presetPreferences";
import { PresetStore } from "./presetStore";
import {
  withNavigation,
  setChoiceMemory,
  saveChoice,
  choiceValues,
  returnToPresets,
} from "./wizardNavigation";
import { openDialog } from "./wizardNavigation";
import { chooseCapabilities } from "./capabilityPicker";
import { chooseTemplateWithLibraries } from "./templateSelection";
import { chooseProjectSetup } from "./editorWizard";
import { chooseDatabricksOptions } from "./databricksWizard";
import { inspectInterpreter } from "./pythonProviders";
import { createProjectTarget } from "./platform";
import * as vscode from "vscode";

import {
  LastSelections,
  ModuleId,
  ProjectActions,
  ProjectModuleDefinition,
  ProjectOptions,
  TemplateDefinition,
  ToolingProfile,
} from "./models";
import { resolveModuleDependencies } from "./moduleGraph";
import { pythonMinor, toPackageName, validateProjectName } from "./naming";

const LAST_SELECTIONS_KEY = "pythonProjectCreator.lastSelections";

export async function runProjectWizard(
  context: vscode.ExtensionContext,
  templates: TemplateDefinition[],
  modules: ProjectModuleDefinition[],
): Promise<ProjectOptions | undefined> {
  return withNavigation(() =>
    runProjectWizardBody(context, templates, modules),
  );
}

async function runProjectWizardBody(
  context: vscode.ExtensionContext,
  templates: TemplateDefinition[],
  modules: ProjectModuleDefinition[],
): Promise<ProjectOptions | undefined> {
  setChoiceMemory();
  const configuration = vscode.workspace.getConfiguration(
    "pythonProjectCreator",
  );
  const rememberLastSelection = configuration.get<boolean>(
    "rememberLastSelection",
    true,
  );
  const configuredPythonVersion = configuration.get<string>(
    "defaultPythonVersion",
    "3.11",
  );
  const last = rememberLastSelection
    ? context.globalState.get<LastSelections>(LAST_SELECTIONS_KEY, {})
    : {};

  const parentUri = await chooseParentFolder(last.parentPath);
  if (!parentUri) {
    return undefined;
  }

  const preferences = readPresetPreferences(context, rememberLastSelection);
  const storage = new PresetStore(context, rememberLastSelection);
  preferences.storage = storage;
  const template = await chooseTemplateWithLibraries(
    templates,
    preferences.state.lastFamily ?? last.templateId,
    undefined,
    [],
    undefined,
    preferences,
  );
  if (!template) {
    return undefined;
  }

  const capabilityIds = await chooseCapabilities(
    modules,
    template.defaultCapabilityIds ?? [],
  );
  if (!capabilityIds) {
    return undefined;
  }

  const suggestedDevelopment = (template.defaultCapabilityIds ?? []).filter(
    (id) => extraDevelopmentIds.includes(id),
  );
  const profile: ToolingProfile = "custom";

  const target = createProjectTarget(parentUri);
  const source = await chooseExecutionSource(
    target,
    template.compatibilityNote
      ? template.recommendedPython
      : (configuredPythonVersion ?? template.recommendedPython),
  );
  if (!source) return undefined;
  const environment = source.environment;
  if (source.sparkConnect) capabilityIds.push("spark-connect");
  if (environment === "databricks") capabilityIds.push("databricks");
  let infrastructureIds: ModuleId[] = [];
  const localEnvironment = environment !== "databricks";
  const selectedPython =
    source.python ??
    (environment === "databricks"
      ? { provider: "uv" as const, executable: undefined }
      : undefined);
  if (!selectedPython) return undefined;
  let projectManager: import("./models").ProjectManager = "uv";
  let pythonProvider = selectedPython.provider;
  let pythonExecutable = selectedPython.executable;
  let pythonVersion: string | undefined =
    source.pythonVersion ??
    (!localEnvironment ? template.recommendedPython : undefined);
  if (pythonProvider === "existing") {
    const channel = vscode.window.createOutputChannel(
      "Python Project Creator: Interpreter",
    );
    context.subscriptions.push(channel);
    pythonVersion = await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: "Reading selected Python version",
        cancellable: true,
      },
      async (_progress, token) => {
        const info = await inspectInterpreter(
          pythonExecutable!,
          undefined,
          createProjectTarget(parentUri),
          channel,
          token,
        );
        pythonExecutable = info.executable;
        return info.version;
      },
    );
  }
  if (!pythonVersion) return undefined;
  if (
    localEnvironment &&
    template.compatibilityNote &&
    pythonMinor(pythonVersion) !== pythonMinor(template.recommendedPython)
  ) {
    const decision = await vscode.window.showWarningMessage(
      template.compatibilityNote,
      { modal: true },
      "Continue",
      ...(pythonProvider === "existing" ? [] : ["Use recommended version"]),
    );
    if (decision === "Use recommended version") {
      pythonVersion = template.recommendedPython;
    } else if (decision !== "Continue") {
      return undefined;
    }
  }

  if (localEnvironment) {
    const config = await chooseLocalConfiguration(
      pythonProvider,
      pythonVersion,
      modules,
      [],
      pythonVersion,
    );
    if (!config) return undefined;
    projectManager = config.projectManager;
    infrastructureIds = config.infrastructure;
  }
  if (pythonProvider === "conda") projectManager = "conda";
  if (projectManager === "conda" && pythonProvider !== "conda") {
    const choice = await vscode.window.showWarningMessage(
      "Conda must manage both Python and the project environment. Use Conda for both?",
      { modal: true },
      "Use Conda for both",
    );
    if (choice !== "Use Conda for both") return undefined;
    pythonProvider = "conda";
    pythonExecutable = undefined;
  }
  const presetOnly =
    !!template.userPresetId && !storage.contains(template.userPresetId);
  const setup = await chooseProjectSetup(last, {
    step: localEnvironment ? 8 : 6,
    development: modules
      .filter((module) => module.category === "development")
      .sort(
        (a, b) =>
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
          ].indexOf(b.id),
      ),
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
      ? (value) =>
          !value.trim()
            ? "Enter a preset name"
            : value.trim().length > 80
              ? "Use at most 80 characters"
              : storage.hasLabel(value) ||
                  templates.some(
                    (item) =>
                      item.label.toLocaleLowerCase() ===
                      value.trim().toLocaleLowerCase(),
                  )
                ? "A preset with this name already exists"
                : undefined
      : validateProjectName,
  });
  if (!setup?.projectName) return undefined;
  let developmentIds = setup.developmentIds ?? [
    "ruff",
    "pytest",
    "pre-commit",
    ...suggestedDevelopment,
  ];
  const selectedModules = resolveModuleDependencies(
    [
      ...capabilityIds,
      ...developmentIds,
      ...infrastructureIds,
      ...(template.defaultCapabilityIds ?? []).filter((id) =>
        aiFrameworkIds.includes(id),
      ),
    ],
    modules,
  );

  if (presetOnly) {
    await storage.finalize(
      { ...template, label: setup.projectName },
      choiceValues(),
    );
    await preferences.save?.(template.userPresetId!);
    void vscode.window.showInformationMessage(
      `Preset "${setup.projectName}" saved. No project was created.`,
    );
    returnToPresets();
  }
  if (!setup.actions.initializeGit) {
    const index = selectedModules.findIndex(
      (module) => module.id === "github-actions",
    );
    if (index >= 0) selectedModules.splice(index, 1);
    developmentIds = developmentIds.filter((id) => id !== "github-actions");
    await saveChoice(
      "Python Project Creator — Step 5: Development tooling — Tools",
      developmentIds,
    );
  }
  const actions = await ensureModuleActionRequirements(
    setup.actions,
    selectedModules,
  );
  if (!actions) {
    return undefined;
  }

  if (!localEnvironment) actions.installPackages = false;
  const editor = { ...setup.editor };

  const normalizedProjectName = setup.projectName;
  const databricks = capabilityIds.includes("databricks")
    ? await chooseDatabricksOptions(normalizedProjectName, true, false, context)
    : undefined;
  if (capabilityIds.includes("databricks") && !databricks) return undefined;
  const options: ProjectOptions = {
    localEnvironment,
    editor,
    databricks,
    projectManager: projectManager,
    pythonProvider: pythonProvider,
    pythonExecutable: pythonExecutable,
    parentUri,
    projectName: normalizedProjectName,
    packageName: toPackageName(normalizedProjectName),
    pythonVersion,
    template,
    profile,
    modules: selectedModules,
    actions,
  };

  if (template.userPresetId) await preferences.save?.(template.userPresetId);
  if (rememberLastSelection) {
    await context.globalState.update(LAST_SELECTIONS_KEY, {
      projectManager: projectManager,
      pythonProvider: pythonProvider,
      parentPath: parentUri.fsPath,
      templateId: template.userPresetId ?? template.id,
      pythonVersion,
      profile,
      customDevelopmentModuleIds:
        profile === "custom" ? developmentIds : last.customDevelopmentModuleIds,
      initializeGit: actions.initializeGit,
      installPackages: actions.installPackages,
      openInVscode: actions.openInVscode,
    } satisfies LastSelections);
  }

  return options;
}

async function chooseParentFolder(
  lastParentPath: string | undefined,
): Promise<vscode.Uri | undefined> {
  const selected = await openDialog({
    canSelectFiles: false,
    canSelectFolders: true,
    canSelectMany: false,
    defaultUri: lastParentPath ? vscode.Uri.file(lastParentPath) : undefined,
    openLabel: "Select parent folder",
    title: "Python Project Creator — Step 1: Project location",
  });
  return selected?.[0];
}

async function ensureModuleActionRequirements(
  actions: ProjectActions,
  modules: ProjectModuleDefinition[],
): Promise<ProjectActions | undefined> {
  const preCommitSelected = modules.some(
    (module) => module.id === "pre-commit",
  );
  if (!preCommitSelected || actions.initializeGit) {
    return actions;
  }

  const decision = await vscode.window.showWarningMessage(
    "The selected development tooling includes pre-commit, but Git " +
      "initialisation was not selected. The configuration can still be " +
      "created, but the hook cannot be installed.",
    { modal: true },
    "Enable Git",
    "Continue without hook",
  );
  if (decision === "Enable Git") {
    return { ...actions, initializeGit: true };
  }
  if (decision === "Continue without hook") {
    return actions;
  }
  return undefined;
}

export async function suggestProjectName(
  parent: vscode.Uri,
  templateId: string,
): Promise<string> {
  const prefix = "python-project-" + templateId + "-";
  let max = 0;
  for (const [name] of await vscode.workspace.fs.readDirectory(parent)) {
    if (name.startsWith(prefix) && /^\d+$/.test(name.slice(prefix.length))) {
      const number = Number(name.slice(prefix.length));
      if (Number.isSafeInteger(number)) max = Math.max(max, number);
    }
  }
  if (!Number.isSafeInteger(max + 1))
    throw new Error("Project sequence limit reached.");
  return prefix + String(max + 1).padStart(2, "0");
}
