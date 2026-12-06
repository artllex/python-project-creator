import { inspectInterpreter } from "./pythonProviders";
import { managers, managerLabel } from "./tooling";
import { createProjectTarget } from "./platform";
import { choosePythonProvider } from "./pythonManagerWizard";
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
import {
  pythonMinor,
  toPackageName,
  validateProjectName,
  validatePythonVersion,
} from "./naming";

const LAST_SELECTIONS_KEY = "pythonProjectCreator.lastSelections";

const PROFILE_MODULES: Record<Exclude<ToolingProfile, "custom">, ModuleId[]> = {
  quick: ["ruff"],
  standard: ["ruff", "pytest", "pre-commit"],
  strict: ["ruff", "pytest", "mypy", "pre-commit"],
};

interface TemplateQuickPickItem extends vscode.QuickPickItem {
  template: TemplateDefinition;
}

interface ProfileQuickPickItem extends vscode.QuickPickItem {
  profile: ToolingProfile;
}

interface ModuleQuickPickItem extends vscode.QuickPickItem {
  module: ProjectModuleDefinition;
}

interface ActionQuickPickItem extends vscode.QuickPickItem {
  action: keyof ProjectActions;
}

export async function runProjectWizard(
  context: vscode.ExtensionContext,
  templates: TemplateDefinition[],
  modules: ProjectModuleDefinition[],
): Promise<ProjectOptions | undefined> {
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

  const template = await chooseTemplate(templates, last.templateId);
  if (!template) {
    return undefined;
  }

  const selectedPython = await choosePythonProvider(
    createProjectTarget(parentUri),
  );
  if (!selectedPython) return undefined;
  let projectManager: import("./models").ProjectManager;
  let pythonProvider = selectedPython.provider;
  let pythonExecutable = selectedPython.executable;
  let pythonVersion: string | undefined;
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
  } else {
    const defaultPythonVersion =
      last.pythonVersion ??
      configuredPythonVersion ??
      template.recommendedPython;
    pythonVersion = await vscode.window.showInputBox({
      title: "Python Project Creator — Step 4: Python version",
      prompt:
        `Python version request: use major.minor for the latest patch offered by your Python manager ` +
        `or major.minor.patch for an exact version ` +
        `(recommended for ${template.label}: ${template.recommendedPython})`,
      value: defaultPythonVersion,
      placeHolder: "3.11",
      ignoreFocusOut: true,
      validateInput: validatePythonVersion,
    });
    if (pythonVersion === undefined) {
      return undefined;
    }
    pythonVersion = pythonVersion.trim();
  }
  if (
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

  if (pythonProvider === "conda") projectManager = "conda";
  else {
    const manager = await vscode.window.showQuickPick(
      managers.map((id) => ({ label: managerLabel(id), id })),
      {
        title: "Python Project Creator — Step 5: Project manager",
        placeHolder: "Who manages dependencies and the project environment?",
        ignoreFocusOut: true,
      },
    );
    if (!manager) return undefined;
    projectManager = manager.id;
    if (projectManager === "conda") {
      const choice = await vscode.window.showWarningMessage(
        "Conda must manage both Python and the project environment. Use Conda for both?",
        { modal: true },
        "Use Conda for both",
      );
      if (choice !== "Use Conda for both") return undefined;
      pythonProvider = "conda";
      pythonExecutable = undefined;
    }
  }

  const initialActions = await chooseActions(last);
  if (!initialActions) {
    return undefined;
  }

  const capabilityIds = await chooseCapabilityModules(modules);
  if (!capabilityIds) {
    return undefined;
  }

  const profile = await chooseProfile(last.profile);
  if (!profile) {
    return undefined;
  }

  const developmentIds =
    profile === "custom"
      ? await chooseCustomDevelopmentModules(
          modules,
          last.customDevelopmentModuleIds,
        )
      : PROFILE_MODULES[profile];
  if (!developmentIds) {
    return undefined;
  }

  const selectedModules = resolveModuleDependencies(
    [...capabilityIds, ...developmentIds],
    modules,
  );
  const actions = await ensureModuleActionRequirements(
    initialActions,
    selectedModules,
  );
  if (!actions) {
    return undefined;
  }

  const projectName = await vscode.window.showInputBox({
    title: "Python Project Creator — Step 9: Project name",
    prompt: "Confirm or edit the suggested project name",
    value: await suggestProjectName(parentUri, template.id),
    validateInput: validateProjectName,
    ignoreFocusOut: true,
  });
  if (projectName === undefined) return undefined;
  const normalizedProjectName = projectName.trim();
  const options: ProjectOptions = {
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

  if (rememberLastSelection) {
    await context.globalState.update(LAST_SELECTIONS_KEY, {
      projectManager: projectManager,
      pythonProvider: pythonProvider,
      parentPath: parentUri.fsPath,
      templateId: template.id,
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
  const selected = await vscode.window.showOpenDialog({
    canSelectFiles: false,
    canSelectFolders: true,
    canSelectMany: false,
    defaultUri: lastParentPath ? vscode.Uri.file(lastParentPath) : undefined,
    openLabel: "Select parent folder",
    title: "Python Project Creator — Step 1: Project location",
  });
  return selected?.[0];
}

async function chooseTemplate(
  templates: TemplateDefinition[],
  lastTemplateId: string | undefined,
): Promise<TemplateDefinition | undefined> {
  const items: TemplateQuickPickItem[] = templates.map((template) => ({
    label: template.label,
    description:
      template.id === lastTemplateId ? "$(history) Last used" : undefined,
    detail:
      `${template.description}\n` +
      `Runtime packages: ${displayList(template.runtimeDependencies)}\n` +
      `Suggested capabilities: ${displayList(template.defaultModules)}`,
    template,
  }));

  items.sort((left, right) => {
    if (left.template.id === lastTemplateId) return -1;
    if (right.template.id === lastTemplateId) return 1;
    return 0;
  });

  const selected = await vscode.window.showQuickPick(items, {
    title: "Python Project Creator — Step 2: Project template",
    placeHolder: "Select a project template",
    matchOnDescription: true,
    matchOnDetail: true,
    ignoreFocusOut: true,
  });
  return selected?.template;
}

async function chooseActions(
  last: LastSelections,
): Promise<ProjectActions | undefined> {
  const items: ActionQuickPickItem[] = [
    {
      label: "$(source-control) Initialize Git repository",
      detail: "Run git init in the generated project.",
      picked: last.initializeGit !== false,
      action: "initializeGit",
    },
    {
      label: "$(cloud-download) Install packages now",
      detail: "Install project dependencies using the selected manager.",
      picked: last.installPackages ?? true,
      action: "installPackages",
    },
    {
      label: "$(window) Open project in a new VS Code window",
      detail: "Open the generated folder after the bootstrap finishes.",
      picked: last.openInVscode ?? true,
      action: "openInVscode",
    },
  ];

  const selected = await vscode.window.showQuickPick(items, {
    title: "Python Project Creator — Step 6: Project setup",
    placeHolder: "Select Git, package installation and opening behaviour",
    canPickMany: true,
    ignoreFocusOut: true,
  });
  if (!selected) {
    return undefined;
  }

  const selectedActions = new Set(
    (selected as ActionQuickPickItem[]).map(
      (item: ActionQuickPickItem) => item.action,
    ),
  );
  return {
    initializeGit: selectedActions.has("initializeGit"),
    installPackages: selectedActions.has("installPackages"),
    openInVscode: selectedActions.has("openInVscode"),
  };
}

async function chooseCapabilityModules(
  modules: ProjectModuleDefinition[],
): Promise<ModuleId[] | undefined> {
  const groups: Array<[string, ModuleId[]]> = [
    ["Notebooks and reports", ["jupyter", "quarto"]],
    ["Data access", ["sqlalchemy"]],
    ["Spark processing", ["pyspark-local", "spark-connect"]],
    ["APIs and communication", ["rest-api", "http-client", "smtp-email"]],
    ["Automation", ["github-actions"]],
  ];
  const items: vscode.QuickPickItem[] = [];
  for (const [label, ids] of groups) {
    const members = ids.flatMap((id) => modules.filter((m) => m.id === id));
    if (!members.length) continue;
    items.push({ label, kind: vscode.QuickPickItemKind.Separator });
    for (const module of members)
      items.push({
        label: module.label,
        detail: module.description,
        picked: false,
        module,
      } as ModuleQuickPickItem);
  }
  const selected = await vscode.window.showQuickPick(items, {
    title: "Python Project Creator — Step 7: Project capabilities",
    placeHolder:
      "Select optional project capabilities (none selected by default)",
    canPickMany: true,
    ignoreFocusOut: true,
  });
  return (selected as ModuleQuickPickItem[] | undefined)
    ?.filter((item) => item.module)
    .map((item) => item.module.id);
}

async function chooseProfile(
  lastProfile: ToolingProfile | undefined,
): Promise<ToolingProfile | undefined> {
  const definitions: Array<{
    profile: ToolingProfile;
    label: string;
    detail: string;
  }> = [
    {
      profile: "standard",
      label: "Standard",
      detail: "Ruff, pytest with coverage, and pre-commit.",
    },
    {
      profile: "quick",
      label: "Quick",
      detail: "Ruff only — suitable for short-lived scripts and exploration.",
    },
    {
      profile: "strict",
      label: "Strict",
      detail:
        "Ruff, pytest with coverage, pre-commit, and mypy static type checking.",
    },
    {
      profile: "custom",
      label: "Custom",
      detail: "Choose development modules individually.",
    },
  ];

  const items: ProfileQuickPickItem[] = definitions.map((definition) => ({
    label: definition.label,
    description:
      definition.profile === lastProfile ? "$(history) Last used" : undefined,
    detail: definition.detail,
    profile: definition.profile,
  }));

  items.sort((left, right) => {
    if (left.profile === lastProfile) return -1;
    if (right.profile === lastProfile) return 1;
    return 0;
  });

  const selected = await vscode.window.showQuickPick(items, {
    title: "Python Project Creator — Step 8: Development tooling",
    placeHolder: "Select the final development tooling profile",
    ignoreFocusOut: true,
  });
  return selected?.profile;
}

async function chooseCustomDevelopmentModules(
  modules: ProjectModuleDefinition[],
  lastIds: ModuleId[] | undefined,
): Promise<ModuleId[] | undefined> {
  const remembered = new Set(lastIds ?? ["ruff"]);
  const items: ModuleQuickPickItem[] = modules
    .filter((module) => module.category === "development")
    .map((module) => ({
      label: module.label,
      detail: module.description,
      picked: remembered.has(module.id),
      module,
    }));

  const selected = await vscode.window.showQuickPick(items, {
    title: "Python Project Creator — Step 8: Development tooling — Custom",
    placeHolder: "Select the final development modules",
    canPickMany: true,
    ignoreFocusOut: true,
  });
  return (selected as ModuleQuickPickItem[] | undefined)?.map(
    (item: ModuleQuickPickItem) => item.module.id,
  );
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

function displayList(values: readonly string[]): string {
  return values.length > 0 ? values.join(", ") : "none";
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
