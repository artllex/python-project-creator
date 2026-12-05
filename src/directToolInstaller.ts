import * as vscode from "vscode";
import { homedir } from "node:os";
import { join } from "node:path";
import { existsSync } from "node:fs";
import { ProjectTarget } from "./models";
import { runProcess, ProcessExecutionError } from "./processRunner";
import { runWslScript } from "./wslRunner";
import { markerPayload } from "./processOutput";
import { installHatchStandalone, windowsHatchPath } from "./hatchStandalone";

export const windowsDirectToolPath = (id: string): string =>
  id === "hatch"
    ? windowsHatchPath()
    : join(
        process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"),
        "PythonProjectCreator",
        "tools",
        id,
        "Scripts",
        id + ".exe",
      );
export async function installDirectTool(
  id: "poetry" | "pdm" | "hatch",
  target: ProjectTarget,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
  destination?: string,
): Promise<string> {
  if (id === "hatch")
    return installHatchStandalone(target, output, token, destination);
  if (target.kind === "windows") {
    const root =
      destination ??
      join(
        process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"),
        "PythonProjectCreator",
        "tools",
        id,
      );
    if (existsSync(root))
      throw new Error(
        "Direct tool destination exists. Select its executable or use another destination; no files were replaced.",
      );
    let python: string | undefined;
    for (const [command, args] of [
      ["py", ["-3"]],
      ["python", []],
      ["python3", []],
    ] as Array<[string, string[]]>) {
      try {
        python = (
          await runProcess(
            command,
            [
              ...args,
              "-c",
              "import sys; assert sys.version_info >= (3,10); print(sys.executable)",
            ],
            { output, token },
          )
        ).stdout.trim();
        break;
      } catch (error) {
        if (!(error instanceof ProcessExecutionError)) throw error;
      }
    }
    if (!python)
      throw new Error(
        "Direct installation of Poetry/PDM requires an installed Python 3.10+. Install Python first or choose With uv.",
      );
    await runProcess(python, ["-m", "venv", root], { output, token });
    await runProcess(
      join(root, "Scripts", "python.exe"),
      ["-m", "pip", "install", id],
      { output, token },
    );
    return join(root, "Scripts", id + ".exe");
  }
  const script = String.raw`set -euo pipefail
id="$1"
root="$2"
if [ -z "$root" ]; then root="$HOME/.local/share/python-project-creator/tools/$id"; fi
if [ -e "$root" ]; then echo 'Direct tool destination exists; no files replaced.' >&2; exit 1; fi
command -v python3 >/dev/null || { echo 'Direct installation requires Python 3.10+ and venv support.' >&2; exit 1; }
python3 -c 'import sys; assert sys.version_info >= (3,10)'
python3 -m venv "$root"
"$root/bin/python" -m pip install "$id"
printf '__PPC_DIRECT__%s\n' "$root/bin/$id"
`;
  return markerPayload(
    (await runWslScript(target, script, [id, destination ?? ""], output, token))
      .stdout,
    "__PPC_DIRECT__",
  );
}
