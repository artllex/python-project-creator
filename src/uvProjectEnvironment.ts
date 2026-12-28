import {
  recoverDownload,
  uvDownloadEnvironment,
  uvDownloadShellDefaults,
} from "./downloadRecovery";
import { runProcess } from "./processRunner";
import { runWslScript } from "./wslRunner";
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
  const run = (args: string[]) => {
    if (!["lock", "sync"].includes(args[0]))
      return runTarget(
        target,
        executable,
        args,
        output,
        token,
        projectPath(target),
      );
    const execute = () =>
      target.kind === "windows"
        ? runProcess(executable, args, {
            cwd: projectPath(target),
            output,
            token,
            env: uvDownloadEnvironment(process.env),
          })
        : runWslScript(
            target,
            'set -euo pipefail\nexport PATH="$HOME/.local/bin:$PATH"\n' +
              uvDownloadShellDefaults +
              'cd "$1"; shift\nexec "$@"\n',
            [projectPath(target), executable, ...args],
            output,
            token,
          );
    output.appendLine(
      "Downloading/resolving packages with network recovery enabled (120-second read timeout by default). Cancel remains available.",
    );
    return recoverDownload(
      execute,
      output,
      token,
      async () =>
        (await vscode.window.showWarningMessage(
          "Package download is still unavailable. Your project is preserved. Retry installation here?",
          "Retry download",
          "Stop",
        )) === "Retry download",
    );
  };
  if (!(await uriExists(vscode.Uri.joinPath(target.projectUri, ".venv"))))
    await run(["venv", "--python", runtime.executable, ".venv"]);
  await run(["lock", "--python", runtime.executable]);
  if (options.actions.installPackages)
    await run(["sync", "--locked", "--python", runtime.executable]);
  // The shared environment adapter verifies the exact Python version after synchronization.
}
