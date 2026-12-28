import { queueProjectCreatedNotice } from "./projectCreatedNotice";
import * as vscode from "vscode";

import { showCommandError } from "./commandUi";

import { hasModule, moduleIds } from "./moduleGraph";
import { loadModules } from "./moduleRepository";
import { toVscodeWorkspaceUri } from "./platform";
import {
  assertProjectTargetAvailable,
  createProjectFiles,
  getPlannedProjectTarget,
} from "./projectFiles";
import { provisionProject } from "./projectProvisioner";
import { loadTemplates } from "./templateRepository";
import { runProjectWizard } from "./wizard";

export async function createProjectCommand(
  context: vscode.ExtensionContext,
  output: vscode.OutputChannel,
): Promise<void> {
  try {
    if (!vscode.workspace.isTrusted)
      throw new Error("Python Project Creator requires a trusted workspace.");
    const [templates, modules] = await Promise.all([
      loadTemplates(context.extensionUri),
      loadModules(context.extensionUri),
    ]);
    const options = await runProjectWizard(context, templates, modules);
    if (!options) {
      return;
    }

    logCreationRequest(output, options);
    const plannedTarget = getPlannedProjectTarget(options);
    await assertProjectTargetAvailable(plannedTarget);

    const result = await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: `Creating ${options.projectName}`,
        cancellable: true,
      },
      async (progress, token) =>
        provisionProject(
          {
            target: plannedTarget,
            options,
            pythonVersion: options.pythonVersion,
            lifecycleModuleIds: moduleIds(options.modules),
            writeFiles: (resolvedPythonVersion, quarto, resolvedOptions) =>
              createProjectFiles(
                resolvedOptions,
                resolvedPythonVersion,
                quarto,
              ),
          },
          progress,
          output,
          token,
        ),
    );

    const summary = creationSummary(options, result);
    output.appendLine(summary);
    if (options.actions.openInVscode) {
      await openProject(result.target, output, context, summary);
      void vscode.window.showInformationMessage(summary);
      return;
    }

    const selection = await vscode.window.showInformationMessage(
      summary,
      "Open project",
    );
    if (selection === "Open project") {
      await openProject(result.target, output, context, summary);
    }
  } catch (error: unknown) {
    await showCommandError(output, "Python Project Creator failed", error);
  }
}

function logCreationRequest(
  output: vscode.OutputChannel,
  options: Awaited<ReturnType<typeof runProjectWizard>> & object,
): void {
  output.clear();
  output.appendLine("Python Project Creator");
  output.appendLine("======================");
  output.appendLine(`Project: ${options.projectName}`);
  output.appendLine(`Template: ${options.template.label}`);
  output.appendLine(`Profile: ${options.profile}`);
  output.appendLine(
    `Modules: ${options.modules.map((module) => module.id).join(", ") || "none"}`,
  );
  output.appendLine(`Python request: ${options.pythonVersion}`);
  output.appendLine(`Parent: ${options.parentUri.fsPath}`);
  output.appendLine(
    `Actions: install=${options.actions.installPackages}, ` +
      `git=${options.actions.initializeGit}, ` +
      `open=${options.actions.openInVscode}`,
  );
}

function creationSummary(
  options: NonNullable<Awaited<ReturnType<typeof runProjectWizard>>>,
  result: Awaited<ReturnType<typeof provisionProject>>,
): string {
  if (options.localEnvironment === false)
    return `Created ${options.projectName}: Databricks workspace project, no local Python environment${result.git ? ", Git initialized" : ""}.`;
  const installSummary = result.packagesInstalled
    ? "packages installed"
    : "environment created; package installation skipped";
  const gitSummary = result.git
    ? ", Git initialized"
    : options.actions.initializeGit
      ? ", Git skipped"
      : "";
  const quartoSummary = hasModule(options.modules, "quarto")
    ? result.quarto
      ? `, Quarto ${result.quarto.version} configured`
      : ", Quarto files added without CLI installation"
    : "";

  return (
    `Created ${options.projectName} with Python ` +
    `${result.runtime!.resolvedVersion}: ${installSummary}` +
    `${gitSummary}${quartoSummary}.`
  );
}

async function openProject(
  target: Awaited<ReturnType<typeof provisionProject>>["target"],
  output: vscode.OutputChannel,
  context: vscode.ExtensionContext,
  summary: string,
): Promise<void> {
  const workspaceUri = toVscodeWorkspaceUri(target);
  try {
    await queueProjectCreatedNotice(context, workspaceUri, summary);
  } catch (error) {
    output.appendLine(
      `Could not queue the new-window success notification: ${String(error)}`,
    );
  }
  output.appendLine(`Opening project in VS Code: ${workspaceUri.toString()}`);
  await vscode.commands.executeCommand("vscode.openFolder", workspaceUri, {
    forceNewWindow: true,
  });
  output.appendLine("VS Code open-folder command completed.");
}
