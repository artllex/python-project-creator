import { spawn } from "node:child_process";

import * as vscode from "vscode";

import { ProcessResult } from "./models";

export class ProcessExecutionError extends Error {
  public constructor(
    message: string,
    public readonly result: ProcessResult,
  ) {
    super(message);
    this.name = "ProcessExecutionError";
  }
}

export async function runProcess(
  command: string,
  args: string[],
  options: {
    cwd?: string;
    stdin?: string;
    output: vscode.OutputChannel;
    token?: vscode.CancellationToken;
    env?: NodeJS.ProcessEnv;
  },
): Promise<ProcessResult> {
  if (!vscode.workspace.isTrusted)
    throw new Error("Python Project Creator requires a trusted workspace.");
  if (options.token?.isCancellationRequested)
    throw new Error("Project creation was cancelled.");
  const { cwd, stdin, output, token, env } = options;
  output.appendLine(`\n> ${formatCommand(command, args)}`);
  if (cwd) {
    output.appendLine(`  cwd: ${cwd}`);
  }

  return new Promise<ProcessResult>((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: env ?? process.env,
      shell: false,
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const cancellation = token?.onCancellationRequested(() => {
      if (!settled) {
        output.appendLine("Cancellation requested; terminating process.");
        child.kill();
      }
    });

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");

    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
      output.append(chunk);
    });

    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
      output.append(chunk);
    });

    child.on("error", (error: NodeJS.ErrnoException) => {
      settled = true;
      cancellation?.dispose();
      const result: ProcessResult = {
        stdout,
        stderr: `${stderr}${error.message}`,
        exitCode: -1,
      };
      reject(
        new ProcessExecutionError(
          `Could not start '${command}'. Ensure it is installed and available in PATH.`,
          result,
        ),
      );
    });

    child.on("close", (code, signal) => {
      if (settled) {
        return;
      }
      settled = true;
      cancellation?.dispose();
      const result: ProcessResult = {
        stdout,
        stderr,
        exitCode: code ?? -1,
      };

      if (token?.isCancellationRequested) {
        reject(new Error("Project creation was cancelled."));
        return;
      }

      if (code === 0) {
        resolve(result);
        return;
      }

      const signalText = signal ? ` (signal: ${signal})` : "";
      reject(
        new ProcessExecutionError(
          `Command failed with exit code ${code ?? "unknown"}${signalText}: ${command}`,
          result,
        ),
      );
    });

    if (stdin !== undefined) {
      child.stdin.write(stdin);
    }
    child.stdin.end();
  });
}

function formatCommand(command: string, args: string[]): string {
  return [command, ...args]
    .map((part) => (/\s|"/.test(part) ? JSON.stringify(part) : part))
    .join(" ");
}
