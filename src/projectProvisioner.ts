import * as vscode from "vscode";

import { ensureGitAvailable, initializeGit } from "./gitRepository";
import { installPreCommitHook } from "./moduleLifecycle";
import {
  GitRuntime,
  ModuleId,
  ProjectOptions,
  ProjectTarget,
  PythonRuntime,
  QuartoRuntime,
} from "./models";
import {
  createPoetryEnvironment,
  ensurePoetryAvailable,
} from "./poetryEnvironment";
import {
  ensureQuartoAvailable,
  verifyQuartoIntegration,
} from "./quartoRuntime";
import { updateProjectStructure } from "./projectStructure";
import { createUvProjectEnvironment } from "./uvProjectEnvironment";
import { preparePythonRuntime } from "./uvRuntime";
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
  ) => Promise<ProjectTarget>;
}

export interface ProjectProvisionResult {
  target: ProjectTarget;
  runtime: PythonRuntime;
  quarto?: QuartoRuntime;
  git?: GitRuntime;
}

export async function provisionProject(
  request: ProjectProvisionRequest,
  progress: vscode.Progress<{ message?: string; increment?: number }>,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<ProjectProvisionResult> {
  if (!vscode.workspace.isTrusted) throw new Error("Python Project Creator requires a trusted workspace.");
  const activeModules = new Set(request.lifecycleModuleIds);
  const policy = buildProvisioningPolicy(
    request.lifecycleModuleIds,
    request.options.actions,
    request.gitRepositoryExists ?? false,
  );

  report(progress, "Resolving Python with uv…", 15);
  const runtime = await preparePythonRuntime(
    request.pythonVersion,
    request.target,
    output,
    token,
  );

  report(progress, "Checking Poetry and optional system tools…", 15);
  const poetryExecutable = request.options.projectManager === "uv" ? runtime.uvExecutable : await ensurePoetryAvailable(
    request.target,
    runtime,
    output,
    token,
  );
  const quarto = policy.configureQuarto
    ? await ensureQuartoAvailable(request.target, runtime, output, token)
    : undefined;
  const git = policy.requireGitRuntime
    ? await ensureGitAvailable(request.target, output, token)
    : undefined;

  report(progress, "Writing project files…", 20);
  const target = await request.writeFiles(runtime.resolvedVersion, quarto);

  report(progress, "Synchronising project environment…", 25);
  if (request.options.projectManager === "uv") {
    await createUvProjectEnvironment(request.options,target,runtime,output,token);
  } else await createPoetryEnvironment(
    request.options,
    target,
    runtime,
    poetryExecutable,
    output,
    token,
  );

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
    poetryExecutable,
    progress,
    output,
    token,
  );

  // Refresh after Poetry and Git have actually created their files.
  await updateProjectStructure(target.projectUri, request.options);

  report(progress, "Checking recommended VS Code extensions…", 10);
  await offerRecommendedExtensionInstallation(
    target,
    request.options,
    output,
    token,
  );

  report(progress, "Finishing…", 5);
  return { target, runtime, quarto, git };
}


async function runModuleLifecycleActions(
  request: ProjectProvisionRequest,
  target: ProjectTarget,
  activeModules: ReadonlySet<ModuleId>,
  quarto: QuartoRuntime | undefined,
  git: GitRuntime | undefined,
  poetryExecutable: string,
  progress: vscode.Progress<{ message?: string; increment?: number }>,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  const installPackages = request.options.actions.installPackages;

  if (activeModules.has("pre-commit")) {
    if (git && installPackages) {
      report(progress, "Installing pre-commit hook…", 5);
      await installPreCommitHook(
        target,
        poetryExecutable,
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
      await verifyQuartoIntegration(target, quarto, output, token);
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

