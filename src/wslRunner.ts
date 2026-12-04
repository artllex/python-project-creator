import * as vscode from "vscode";

import { ProcessResult, WslTarget } from "./models";
import { runProcess } from "./processRunner";

export async function runWslScript(
  target: WslTarget,
  script: string,
  scriptArgs: string[],
  output: vscode.OutputChannel,
  token?: vscode.CancellationToken,
): Promise<ProcessResult> {
  return runWslScriptAsUser(
    target,
    undefined,
    script,
    scriptArgs,
    output,
    token,
  );
}

export async function runWslScriptAsRoot(
  target: WslTarget,
  script: string,
  scriptArgs: string[],
  output: vscode.OutputChannel,
  token?: vscode.CancellationToken,
): Promise<ProcessResult> {
  return runWslScriptAsUser(
    target,
    "root",
    script,
    scriptArgs,
    output,
    token,
  );
}

async function runWslScriptAsUser(
  target: WslTarget,
  user: string | undefined,
  script: string,
  scriptArgs: string[],
  output: vscode.OutputChannel,
  token?: vscode.CancellationToken,
): Promise<ProcessResult> {
  const userArgs = user ? ["-u", user] : [];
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
      stdin: script,
      output,
      token,
    },
  );
}
