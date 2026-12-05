import * as vscode from "vscode";
import { ProjectOptions, ProjectTarget, PythonRuntime } from "./models";
import { uriExists } from "./workspaceFs";
import { runTarget, projectPath } from "./tooling";

export async function createUvProjectEnvironment(
  options: ProjectOptions,
  target: ProjectTarget,
  runtime: PythonRuntime,
  executable: string,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  const run = (args: string[]) =>
    runTarget(target, executable, args, output, token, projectPath(target));
  if (!(await uriExists(vscode.Uri.joinPath(target.projectUri, ".venv"))))
    await run(["venv", "--python", runtime.executable, ".venv"]);
  await run(["lock", "--python", runtime.executable]);
  if (options.actions.installPackages)
    await run(["sync", "--locked", "--python", runtime.executable]);
  // The shared environment adapter verifies the exact Python version after synchronization.
}
