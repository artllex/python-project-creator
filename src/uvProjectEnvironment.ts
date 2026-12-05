import * as vscode from "vscode";
import { ProjectOptions, ProjectTarget, PythonRuntime } from "./models";
import { uriExists } from "./workspaceFs";
import { runProcess } from "./processRunner";
import { runWslScript } from "./wslRunner";

export async function createUvProjectEnvironment(
  options: ProjectOptions,
  target: ProjectTarget,
  runtime: PythonRuntime,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  const run = async (args: string[]) =>
    target.kind === "windows"
      ? runProcess(runtime.uvExecutable, args, {
          cwd: target.projectPath,
          output,
          token,
        })
      : runWslScript(
          target,
          'set -euo pipefail\ncd "$1"\nshift\nexec "$@"\n',
          [target.linuxPath, runtime.uvExecutable, ...args],
          output,
          token,
        );
  if (!(await uriExists(vscode.Uri.joinPath(target.projectUri, ".venv"))))
    await run(["venv", "--python", runtime.executable, ".venv"]);
  await run(["lock", "--python", runtime.executable]);
  if (options.actions.installPackages)
    await run(["sync", "--locked", "--python", runtime.executable]);
  const code = "import sys; print('.'.join(map(str, sys.version_info[:3])))";
  const result =
    target.kind === "windows"
      ? await runProcess(
          target.projectPath + "\\.venv\\Scripts\\python.exe",
          ["-c", code],
          { output, token },
        )
      : await runWslScript(
          target,
          'set -euo pipefail\n"$1/.venv/bin/python" -c "$2"\n',
          [target.linuxPath, code],
          output,
          token,
        );
  if (result.stdout.trim() !== runtime.resolvedVersion)
    throw new Error(
      "uv environment Python version differs from the resolved interpreter.",
    );
}
