import { selectTemplateLibraries } from "./templateSelection";
import { createProjectTarget } from "./platform";
import * as vscode from "vscode";
import { showCommandError } from "./commandUi";
import { chooseWorkspaceFolder } from "./moduleAdditionWizard";
import { readOrAdoptManifest } from "./projectAdoption";
import { updateProjectDocumentation } from "./projectDocumentation";
import { ProjectFilePlan } from "./filePlan";
import { loadModules } from "./moduleRepository";
import { loadTemplates } from "./templateRepository";
import { resolveModuleDependencies } from "./moduleGraph";
import { uriExists } from "./workspaceFs";
import type { ProjectOptions } from "./models";

export async function refreshGuidesCommand(
  context: vscode.ExtensionContext,
  output: vscode.OutputChannel,
): Promise<void> {
  try {
    if (!vscode.workspace.isTrusted)
      throw new Error("Python Project Creator requires a trusted workspace.");
    const folder = await chooseWorkspaceFolder();
    if (!folder) return;
    createProjectTarget(folder.uri);
    if (
      !(await uriExists(
        vscode.Uri.joinPath(folder.uri, ".python-project-creator.json"),
      ))
    )
      throw new Error(
        "This folder has no creator manifest. Use Add Modules to adopt a compatible project first.",
      );
    const [templates, modules] = await Promise.all([
      loadTemplates(context.extensionUri),
      loadModules(context.extensionUri),
    ]);
    const manifest = await readOrAdoptManifest(folder.uri, modules);
    if (!manifest) return;
    const template = templates.find((item) => item.id === manifest.templateId);
    if (!template) throw new Error(`Unknown template: ${manifest.templateId}`);
    const options: ProjectOptions = {
      parentUri: folder.uri,
      projectName: manifest.projectName,
      packageName: manifest.packageName,
      pythonVersion: manifest.pythonRequested,
      editor: manifest.editor,
      pythonExecutable: manifest.pythonExecutable,
      pythonProvider: manifest.pythonProvider,
      projectManager: manifest.projectManager,
      template: {
        ...selectTemplateLibraries(template, manifest.templateLibraries),
        additionalRequirements: manifest.additionalRequirements,
        ai: manifest.ai,
        presetVariantId: manifest.presetVariantId,
      },
      profile: manifest.profile,
      modules: resolveModuleDependencies(manifest.modules, modules),
      actions: {
        initializeGit: false,
        installPackages: false,
        openInVscode: false,
      },
    };
    const io = new ProjectFilePlan();
    const summary = await updateProjectDocumentation(
      folder.uri,
      options,
      (await uriExists(vscode.Uri.joinPath(folder.uri, ".git"))) ||
        options.modules.some((module) => module.id === "pre-commit"),
      io,
    );
    await io.apply();
    for (const name of summary.preserved)
      output.appendLine(`Preserved guide: docs/guides/${name}`);
    output.appendLine(
      `Refreshed project guides: ${folder.uri.fsPath}. Edited or unrecognized guides were preserved.`,
    );
    await vscode.window.showInformationMessage(
      "Project guides refreshed. Edited or unrecognized guides were preserved.",
    );
  } catch (error) {
    await showCommandError(output, "Could not refresh project guides", error);
  }
}
