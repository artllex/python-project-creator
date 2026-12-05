import * as vscode from "vscode";
import { ProjectOptions, ProjectTarget, PythonRuntime } from "./models";
import { runTarget, projectPath } from "./tooling";

export async function createPoetryEnvironment(
  options: ProjectOptions,
  target: ProjectTarget,
  runtime: PythonRuntime,
  executable: string,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  const run = (args: string[]) =>
    runTarget(target, executable, args, output, token, projectPath(target));
  await run(["config", "virtualenvs.in-project", "true", "--local"]);
  await run(["env", "use", runtime.executable]);
  await run(["lock"]);
  if (options.actions.installPackages) await run(["install"]);
  // createProjectEnvironment verifies the exact Python through the local executable for every manager.
}
