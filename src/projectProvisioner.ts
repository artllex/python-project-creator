import { prepareAiRuntime } from "./aiRuntime";
import { ensureSparkRuntime } from "./javaRuntime";
import * as vscode from "vscode";
import { readText, writeText } from "./workspaceFs";
import { parseJsoncObject, mergeJsoncDefaults } from "./jsoncDocument";
import { renderVscodeSettings } from "./render";

import { ensureGitAvailable, initializeGit } from "./gitRepository";
import {
  GitRuntime,
  ModuleId,
  ProjectOptions,
  ResolvedProjectOptions,
  ProjectTarget,
  PythonRuntime,
  QuartoRuntime,
} from "./models";
import {
  ensureQuartoAvailable,
  verifyQuartoIntegration,
} from "./quartoRuntime";
import { updateProjectStructure } from "./projectStructure";
import { resolvePython } from "./pythonProviders";
import { ensureTool, runProjectTool } from "./tooling";
import { createProjectEnvironment } from "./projectEnvironments";
import { buildProvisioningPolicy } from "./provisioningPolicy";
import { offerRecommendedExtensionInstallation } from "./vscodeExtensions";

export interface ProjectProvisionRequest {
  target: ProjectTarget;
  options: ProjectOptions;
  pythonVersion: string;
  lifecycleModuleIds: readonly ModuleId[];
  gitRepositoryExists?: boolean;
  writeFiles: (
    resolvedPythonVersion: string,
    quarto: QuartoRuntime | undefined,
    options: ProjectOptions,
  ) => Promise<ProjectTarget>;
}

export interface ProjectProvisionResult {
  target: ProjectTarget;
  runtime?: PythonRuntime;
  quarto?: QuartoRuntime;
  git?: GitRuntime;
  packagesInstalled: boolean;
}

export async function provisionProject(
  request: ProjectProvisionRequest,
  progress: vscode.Progress<{ message?: string; increment?: number }>,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<ProjectProvisionResult> {
  if (!vscode.workspace.isTrusted)
    throw new Error("Python Project Creator requires a trusted workspace.");
  if (request.options.localEnvironment === false) {
    if (token.isCancellationRequested) throw new vscode.CancellationError();
    if (!request.options.modules.some((module) => module.id === "databricks"))
      throw new Error("Workspace-only projects require Databricks.");
    const options = {
      ...request.options,
      actions: { ...request.options.actions, installPackages: false },
    };
    const git = options.actions.initializeGit
      ? await ensureGitAvailable(request.target, output, token)
      : undefined;
    report(
      progress,
      "Writing Databricks project files (no local Python installation)�",
      50,
    );
    const target = await request.writeFiles("", undefined, options);
    if (git) await initializeGit(target, git, output, token);
    await updateProjectStructure(target.projectUri, options);
    await offerRecommendedExtensionInstallation(target, options, output, token);
    output.appendLine(
      "Workspace-only: dependencies declared in pyproject.toml; no local or remote package installation performed.",
    );
    return { target, git, packagesInstalled: false };
  }
  const activeModules = new Set(request.lifecycleModuleIds);
  const policy = buildProvisioningPolicy(
    request.lifecycleModuleIds,
    request.options.actions,
    request.gitRepositoryExists ?? false,
  );

  report(progress, "Resolving the selected Python interpreter…", 15);
  const runtime = await resolvePython(
    request.options,
    request.pythonVersion,
    request.target,
    output,
    token,
  );

  const manager = request.options.projectManager ?? "poetry";
  const options: ResolvedProjectOptions = {
    ...request.options,
    pythonExecutable: runtime.executable,
    pythonProvider: runtime.manager,
    projectManager: manager,
  };
  request = { ...request, options };
  report(
    progress,
    "Checking the selected project manager and system tools…",
    15,
  );
  const managerExecutable = await ensureTool(
    manager,
    request.target,
    output,
    token,
  );
  options.projectManagerExecutable = managerExecutable;
  if (manager === "conda") options.condaExecutable = managerExecutable;
  options.javaHome = await ensureSparkRuntime(
    options,
    request.target,
    output,
    token,
  );
  await prepareAiRuntime(options, request.target, runtime, output, token);
  let quarto =
    policy.configureQuarto && manager !== "conda"
      ? await ensureQuartoAvailable(request.target, runtime, output, token)
      : undefined;
  const git = policy.requireGitRuntime
    ? await ensureGitAvailable(request.target, output, token)
    : undefined;

  report(progress, "Writing project files…", 20);
  const target = await request.writeFiles(
    runtime.resolvedVersion,
    quarto,
    options,
  );

  report(
    progress,
    manager === "uv"
      ? "Downloading packages and synchronising environment — transient network failures are retried automatically…"
      : "Synchronising project environment…",
    25,
  );
  await createProjectEnvironment(
    request.options,
    target,
    runtime,
    managerExecutable,
    output,
    token,
  );
  if (manager === "conda" && policy.configureQuarto) {
    quarto = await ensureQuartoAvailable(target, runtime, output, token);
    if (quarto) {
      const settingsUri = vscode.Uri.joinPath(
        target.projectUri,
        ".vscode",
        "settings.json",
      );
      const current = await readText(settingsUri);
      const merged = mergeJsoncDefaults(
        current,
        parseJsoncObject(renderVscodeSettings(target, request.options, quarto)),
      );
      if (merged !== current) await writeText(settingsUri, merged);
    }
  }

  if (git && request.options.actions.initializeGit) {
    report(progress, "Initializing Git repository…", 5);
    await initializeGit(target, git, output, token);
  }

  await runModuleLifecycleActions(
    request,
    target,
    activeModules,
    quarto,
    git,
    managerExecutable,
    progress,
    output,
    token,
  );

  // Refresh after the project manager and Git have actually created their files.
  await updateProjectStructure(target.projectUri, request.options);

  report(progress, "Checking recommended VS Code extensions…", 10);
  await offerRecommendedExtensionInstallation(
    target,
    request.options,
    output,
    token,
  );

  report(progress, "Finishing…", 5);
  return {
    target,
    runtime,
    quarto,
    git,
    packagesInstalled: options.actions.installPackages,
  };
}

async function runModuleLifecycleActions(
  request: ProjectProvisionRequest,
  target: ProjectTarget,
  activeModules: ReadonlySet<ModuleId>,
  quarto: QuartoRuntime | undefined,
  git: GitRuntime | undefined,
  managerExecutable: string,
  progress: vscode.Progress<{ message?: string; increment?: number }>,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  const installPackages = request.options.actions.installPackages;

  if (activeModules.has("pre-commit")) {
    if (git && installPackages) {
      report(progress, "Installing pre-commit hook…", 5);
      await runProjectTool(
        request.options.projectManager ?? "poetry",
        managerExecutable,
        target,
        ["pre-commit", "install"],
        output,
        token,
      );
    } else {
      output.appendLine(
        "pre-commit configuration was generated, but the Git hook was not " +
          "installed because Git or package installation was skipped.",
      );
    }
  }

  if (activeModules.has("quarto")) {
    if (quarto && installPackages) {
      report(progress, "Checking Quarto and Jupyter integration…", 5);
      await verifyQuartoIntegration(
        target,
        quarto,
        output,
        token,
        request.options.projectManager ?? "poetry",
      );
    } else if (!quarto) {
      output.appendLine(
        "Quarto project files were added without installing the Quarto CLI.",
      );
    } else {
      output.appendLine(
        "Quarto-Jupyter verification was skipped because package " +
          "installation was disabled.",
      );
    }
  }
}

function report(
  progress: vscode.Progress<{ message?: string; increment?: number }>,
  message: string,
  increment: number,
): void {
  progress.report({ message, increment });
}
