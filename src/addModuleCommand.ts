import { readPresetPreferences } from "./presetPreferences";
import * as vscode from "vscode";

import { showCommandError } from "./commandUi";

import { runModuleAdditionWizard } from "./moduleAdditionWizard";
import { loadModules } from "./moduleRepository";
import { ProjectManifest } from "./models";
import { provisionProject } from "./projectProvisioner";
import { updateGeneratedProject } from "./projectUpdater";
import { loadTemplates } from "./templateRepository";

export async function addModuleCommand(
  context: vscode.ExtensionContext,
  output: vscode.OutputChannel,
  configureTemplate = false,
): Promise<void> {
  try {
    if (!vscode.workspace.isTrusted)
      throw new Error("Python Project Creator requires a trusted workspace.");
    const [templates, modules] = await Promise.all([
      loadTemplates(context.extensionUri),
      loadModules(context.extensionUri),
    ]);
    const request = await runModuleAdditionWizard(
      templates,
      modules,
      configureTemplate,
      readPresetPreferences(
        context,
        vscode.workspace
          .getConfiguration("pythonProjectCreator")
          .get("rememberLastSelection", true),
      ),
      context,
    );
    if (!request) {
      return;
    }

    logRequest(output, request.manifest.projectName, request.addedModuleIds, {
      installPackages: request.options.actions.installPackages,
      initializeGit: request.options.actions.initializeGit,
    });

    await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: `${configureTemplate ? "Updating template in" : "Adding modules to"} ${request.manifest.projectName}`,
        cancellable: true,
      },
      async (progress, token) => {
        await provisionProject(
          {
            target: request.target,
            options: request.options,
            pythonVersion: request.manifest.pythonResolved,
            lifecycleModuleIds: request.addedModuleIds,
            gitRepositoryExists: request.gitRepositoryExists,
            writeFiles: async (
              resolvedPythonVersion,
              quarto,
              resolvedOptions,
            ) => {
              const normalizedManifest: ProjectManifest = {
                ...request.manifest,
                pythonResolved: resolvedPythonVersion,
              };
              await updateGeneratedProject(
                request.target,
                normalizedManifest,
                resolvedOptions,
                request.addedModuleIds,
                quarto,
                request.gitRepositoryExists,
              );
              return request.target;
            },
          },
          progress,
          output,
          token,
        );
      },
    );

    await vscode.window.showInformationMessage(
      configureTemplate
        ? `Template updated: ${request.options.template.label}. Existing dependencies and user files were preserved.`
        : `Added modules to ${request.manifest.projectName}: ` +
            `${request.addedModuleIds.join(", ")}.`,
    );
  } catch (error: unknown) {
    await showCommandError(output, "Could not add project modules", error);
  }
}

function logRequest(
  output: vscode.OutputChannel,
  projectName: string,
  addedModuleIds: readonly string[],
  actions: { installPackages: boolean; initializeGit: boolean },
): void {
  output.clear();
  output.appendLine("Python Project Creator — Add Modules");
  output.appendLine("====================================");
  output.appendLine(`Project: ${projectName}`);
  output.appendLine(`Adding: ${addedModuleIds.join(", ")}`);
  output.appendLine(
    `Install packages: ${actions.installPackages ? "yes" : "no"}`,
  );
  output.appendLine(`Initialize Git: ${actions.initializeGit ? "yes" : "no"}`);
}
