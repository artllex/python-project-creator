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
): Promise<ModuleAdditionRequest | undefined> {
  const workspaceFolder = await chooseWorkspaceFolder();
  if (!workspaceFolder) {
    return undefined;
  }

  const manifest = await readOrAdoptManifest(workspaceFolder.uri, allModules);
  if (!manifest) {
    return undefined;
  }

  const template = templates.find(
    (candidate) => candidate.id === manifest.templateId,
  );
  if (!template) {
    throw new Error(
      `Template '${manifest.templateId}' from the project manifest is not available.`,
    );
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
  if (available.length === 0) {
    await vscode.window.showInformationMessage(
      "All available Python Project Creator modules are already present.",
    );
    return undefined;
  }

  const selected = await chooseModules(available);
  if (!selected || selected.length === 0) {
    return undefined;
  }

  const resolvedModules = resolveModuleDependencies(
    [...manifest.modules, ...selected.map((module) => module.id)],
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

  const installPackages = await choosePackageInstall(
    manifest.projectName,
    addedModuleIds.length,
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

  const selected = await vscode.window.showQuickPick(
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
      module.category === "capability"
        ? "Project capability"
        : "Development tooling",
    detail:
      module.description +
      (module.requiresModules.length
        ? ` Requires: ${module.requiresModules.join(", ")}.`
        : ""),
    module,
  }));

  const selected = await vscode.window.showQuickPick(items, {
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
): Promise<boolean | undefined> {
  const choice = await vscode.window.showInformationMessage(
    `Add ${moduleCount} module(s) to ${projectName}?`,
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
