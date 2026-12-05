import { randomUUID } from "node:crypto";
import * as vscode from "vscode";

import { ProcessResult, WslTarget } from "./models";
import { runProcess } from "./processRunner";

export async function runWslScript(
  target: WslTarget,
  script: string,
  scriptArgs: string[],
  output: vscode.OutputChannel,
  token?: vscode.CancellationToken,
  timeoutMs?: number,
): Promise<ProcessResult> {
  return runWslScriptAsUser(
    target,
    undefined,
    script,
    scriptArgs,
    output,
    token,
    timeoutMs,
  );
}

export async function runWslScriptAsRoot(
  target: WslTarget,
  script: string,
  scriptArgs: string[],
  output: vscode.OutputChannel,
  token?: vscode.CancellationToken,
  timeoutMs?: number,
): Promise<ProcessResult> {
  return runWslScriptAsUser(
    target,
    "root",
    script,
    scriptArgs,
    output,
    token,
    timeoutMs,
  );
}

async function runWslScriptAsUser(
  target: WslTarget,
  user: string | undefined,
  script: string,
  scriptArgs: string[],
  output: vscode.OutputChannel,
  token?: vscode.CancellationToken,
  timeoutMs?: number,
): Promise<ProcessResult> {
  const userArgs = user ? ["-u", user] : [];
  const groupFile = `/tmp/ppc-process-${randomUUID()}.pid`;
  const delimiter = `PPC_${randomUUID().replaceAll("-", "")}`;
  const wrapped = `set -euo pipefail
# setsid isolates exactly this command and its descendants.
command -v setsid >/dev/null
trap 'rm -f -- "${groupFile}"' EXIT
setsid --wait bash -c 'printf "%s" "$$" > "$1"; shift; exec bash -s -- "$@"' -- '${groupFile}' "$@" <<'${delimiter}' &
${script}
${delimiter}
wait "$!"
`;
  return runProcess(
    "wsl.exe",
    [
      "-d",
      target.distroName,
      ...userArgs,
      "--",
      "bash",
      "-s",
      "--",
      ...scriptArgs,
    ],
    {
      stdin: wrapped,
      terminate: async () => {
        await runProcess(
          "wsl.exe",
          [
            "-d",
            target.distroName,
            ...userArgs,
            "--",
            "bash",
            "-s",
            "--",
            groupFile,
          ],
          {
            output,
            timeoutMs: 4000,
            stdin:
              'for attempt in $(seq 1 40); do if [ -s "$1" ]; then group=$(cat "$1"); kill -KILL -- "-$group" 2>/dev/null || true; exit 0; fi; sleep 0.05; done',
          },
        );
      },
      output,
      token,
      timeoutMs,
    },
  );
}
