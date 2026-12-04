import * as vscode from "vscode";

import { ProjectTarget } from "./models";
import { runProcess } from "./processRunner";
import { runWslScript } from "./wslRunner";

export async function installPreCommitHook(
  target: ProjectTarget,
  poetryExecutable: string,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  if (target.kind === "windows") {
    await runProcess(poetryExecutable, ["run", "pre-commit", "install"], {
      cwd: target.projectPath,
      output,
      token,
    });
    return;
  }

  const script = String.raw`set -euo pipefail
poetry_path="$1"
project_dir="$2"
cd "$project_dir"
"$poetry_path" run pre-commit install
`;
  await runWslScript(
    target,
    script,
    [poetryExecutable, target.linuxPath],
    output,
    token,
  );
}
