import { infrastructureIds, aiFrameworkIds } from "./moduleSections";
import {
  chooseWorkEnvironment,
  chooseInfrastructure,
} from "./workEnvironmentWizard";
import type { PresetPreferences } from "./presetVariants";
import { withNavigation } from "./wizardNavigation";
import { quickPick } from "./wizardNavigation";
import { chooseCapabilities } from "./capabilityPicker";
import {
  chooseTemplateWithLibraries,
  selectTemplateLibraries,
} from "./templateSelection";
import { pythonMinor } from "./naming";
import { chooseDatabricksOptions } from "./databricksWizard";
import * as vscode from "vscode";

import { newlyAddedModuleIds, resolveModuleDependencies } from "./moduleGraph";
import {
  ProjectManifest,
  ProjectModuleDefinition,
  ProjectOptions,
  ProjectTarget,
  TemplateDefinition,
} from "./models";
import { createProjectTarget } from "./platform";
import { readOrAdoptManifest } from "./projectAdoption";
import { uriExists } from "./workspaceFs";

interface ModuleQuickPickItem extends vscode.QuickPickItem {
  module: ProjectModuleDefinition;
}

export interface ModuleAdditionRequest {
  workspaceFolder: vscode.WorkspaceFolder;
  target: ProjectTarget;
  manifest: ProjectManifest;
  options: ProjectOptions;
  addedModuleIds: ReturnType<typeof newlyAddedModuleIds>;
  gitRepositoryExists: boolean;
}

export async function runModuleAdditionWizard(
  templates: readonly TemplateDefinition[],
  allModules: readonly ProjectModuleDefinition[],
  configureTemplate = false,
  preferences?: PresetPreferences,
  context?: vscode.ExtensionContext,
): Promise<ModuleAdditionRequest | undefined> {
  return withNavigation(() =>
    runModuleAdditionWizardBody(
      templates,
      allModules,
      configureTemplate,
      preferences,
      context,
    ),
  );
}

async function runModuleAdditionWizardBody(
  templates: readonly TemplateDefinition[],
  allModules: readonly ProjectModuleDefinition[],
  configureTemplate = false,
  preferences?: PresetPreferences,
  context?: vscode.ExtensionContext,
): Promise<ModuleAdditionRequest | undefined> {
  const workspaceFolder = await chooseWorkspaceFolder();
  if (!workspaceFolder) {
    return undefined;
  }

  const manifest = await readOrAdoptManifest(workspaceFolder.uri, allModules);
  if (!manifest) {
    return undefined;
  }

  let template = templates.find(
    (candidate) => candidate.id === manifest.templateId,
  );
  if (!template) {
    throw new Error(
      `Template '${manifest.templateId}' from the project manifest is not available.`,
    );
  }

  template = {
    ...selectTemplateLibraries(template, manifest.templateLibraries),
    additionalRequirements: manifest.additionalRequirements,
    ai: manifest.ai,
    presetVariantId: manifest.presetVariantId,
  };
  let capabilityIds: import("./models").ModuleId[] = [];
  let generateExample = false;
  if (configureTemplate) {
    const picked = await chooseTemplateWithLibraries(
      templates,
      manifest.templateId,
      manifest.templateLibraries,
      manifest.additionalRequirements,
      manifest.ai,
      preferences,
      manifest.presetVariantId,
    );
    if (!picked) return undefined;
    template = picked;
    const capabilities = await chooseCapabilities(allModules, [
      ...manifest.modules.filter(
        (id) =>
          allModules.find((module) => module.id === id)?.category ===
          "capability",
      ),
      ...(template.defaultCapabilityIds ?? []),
    ]);
    if (!capabilities) return undefined;
    const environment = await chooseWorkEnvironment(
      manifest.modules.includes("databricks"),
    );
    if (!environment) return undefined;
    const infrastructure = await chooseInfrastructure(
      environment,
      allModules,
      manifest.modules,
      capabilities.includes("quarto"),
    );
    if (!infrastructure) return undefined;
    capabilityIds = [
      ...capabilities,
      ...infrastructure,
      ...(template.defaultCapabilityIds ?? []).filter((id) =>
        aiFrameworkIds.includes(id),
      ),
      ...(environment === "databricks" ? ["databricks" as const] : []),
    ];
    if (
      template.compatibilityNote &&
      pythonMinor(manifest.pythonResolved) !==
        pythonMinor(template.recommendedPython)
    ) {
      const answer = await vscode.window.showWarningMessage(
        `${template.compatibilityNote} Existing Python ${manifest.pythonResolved} will be preserved. Continue only with a compatible library selection.`,
        { modal: true },
        "Continue",
      );
      if (answer !== "Continue") return undefined;
    }
    const example = await quickPick(
      [
        { label: "No example", value: false },
        { label: "Generate a short template example", value: true },
      ],
      { title: "Template example", ignoreFocusOut: true },
    );
    if (!example) return undefined;
    generateExample = example.value;
  }
  const installedIds = new Set(manifest.modules);
  const available = allModules
    .filter(
      (module) =>
        !installedIds.has(module.id) &&
        !(module.id === "pyspark-local" && installedIds.has("spark-connect")) &&
        !(module.id === "spark-connect" && installedIds.has("pyspark-local")),
    )
    .sort(compareModules);
  if (!configureTemplate && available.length === 0) {
    await vscode.window.showInformationMessage(
      "All available Python Project Creator modules are already present.",
    );
    return undefined;
  }

  const selected = configureTemplate ? [] : await chooseModules(available);
  if (!selected || (!configureTemplate && selected.length === 0)) {
    return undefined;
  }

  const resolvedModules = resolveModuleDependencies(
    [
      ...manifest.modules,
      ...selected.map((module) => module.id),
      ...capabilityIds,
      ...(!configureTemplate ? (template.defaultCapabilityIds ?? []) : []),
    ],
    allModules,
  );
  const addedModuleIds = newlyAddedModuleIds(manifest.modules, resolvedModules);

  const databricks = addedModuleIds.includes("databricks")
    ? await chooseDatabricksOptions(
        manifest.projectName,
        false,
        await uriExists(
          vscode.Uri.joinPath(workspaceFolder.uri, "databricks.yml"),
        ),
        context,
      )
    : undefined;
  if (addedModuleIds.includes("databricks") && !databricks) return undefined;

  const gitRepositoryExists = await uriExists(
    vscode.Uri.joinPath(workspaceFolder.uri, ".git"),
  );
  const initializeGit = await chooseGitAction(
    addedModuleIds.includes("pre-commit"),
    gitRepositoryExists,
  );
  if (initializeGit === undefined) {
    return undefined;
  }

  const installPackages =
    manifest.localEnvironment === false
      ? false
      : await choosePackageInstall(
          manifest.projectName,
          addedModuleIds.length,
          configureTemplate,
        );
  if (installPackages === undefined) {
    return undefined;
  }

  return {
    workspaceFolder,
    target: createProjectTarget(workspaceFolder.uri),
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

export async function chooseWorkspaceFolder(): Promise<
  vscode.WorkspaceFolder | undefined
> {
  const folders = vscode.workspace.workspaceFolders ?? [];
  if (folders.length === 0) {
    await vscode.window.showErrorMessage(
      "Open a Python project before adding modules.",
    );
    return undefined;
  }
  if (folders.length === 1) {
    return folders[0];
  }

  const selected = await quickPick(
    folders.map((folder) => ({
      label: folder.name,
      description: folder.uri.fsPath,
      folder,
    })),
    {
      title: "Python Project Creator: Select project",
      placeHolder: "Select the workspace folder to update",
    },
  );
  return selected?.folder;
}

async function chooseModules(
  available: readonly ProjectModuleDefinition[],
): Promise<ProjectModuleDefinition[] | undefined> {
  const items: ModuleQuickPickItem[] = available.map((module) => ({
    label: module.label,
    description:
      infrastructureIds.includes(module.id) || module.id === "databricks"
        ? "Execution infrastructure"
        : module.category === "capability"
          ? "Project capability"
          : "Development tooling",
    detail:
      module.description +
      (module.requiresModules.length
        ? ` Requires: ${module.requiresModules.join(", ")}.`
        : ""),
    module,
  }));

  const selected = await quickPick(items, {
    title: "Python Project Creator: Add Modules to Current Project",
    placeHolder: "Select one or more capabilities or development tools",
    canPickMany: true,
    ignoreFocusOut: true,
  });
  return (selected as ModuleQuickPickItem[] | undefined)?.map(
    (item) => item.module,
  );
}

async function chooseGitAction(
  addingPreCommit: boolean,
  gitRepositoryExists: boolean,
): Promise<boolean | undefined> {
  if (!addingPreCommit || gitRepositoryExists) {
    return false;
  }

  const choice = await vscode.window.showWarningMessage(
    "pre-commit is being added, but this project is not a Git repository. " +
      "Initialise Git so the hook can be installed?",
    { modal: true },
    "Initialize Git",
    "Add without hook",
  );
  if (!choice) {
    return undefined;
  }
  return choice === "Initialize Git";
}

async function choosePackageInstall(
  projectName: string,
  moduleCount: number,
  configureTemplate = false,
): Promise<boolean | undefined> {
  const choice = await vscode.window.showInformationMessage(
    configureTemplate
      ? `Update the template in ${projectName}? Selected libraries will be added; existing dependencies, code, Python and manager will be preserved. Unchecking a library does not uninstall it from an existing project.`
      : `Add ${moduleCount} module(s) to ${projectName}?`,
    { modal: true },
    "Add and install packages",
    "Add without package install",
  );
  if (!choice) {
    return undefined;
  }
  return choice === "Add and install packages";
}

function compareModules(
  left: ProjectModuleDefinition,
  right: ProjectModuleDefinition,
): number {
  if (left.category !== right.category) {
    return left.category === "capability" ? -1 : 1;
  }
  return left.label.localeCompare(right.label);
}
