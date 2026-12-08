import { gitConfigEnvironment } from "./gitConfigEnvironment";
import { spawn, ChildProcess } from "node:child_process";
import { performance } from "node:perf_hooks";
import * as vscode from "vscode";
import { ProcessResult } from "./models";

export class ProcessExecutionError extends Error {
  public constructor(
    message: string,
    public readonly result: ProcessResult,
    public readonly reason: "missing" | "exit" = "exit",
  ) {
    super(message);
    this.name = "ProcessExecutionError";
  }
}
export class ProcessCancelledError extends Error {
  constructor() {
    super("Project creation was cancelled.");
    this.name = "ProcessCancelledError";
  }
}
export class ProcessTimeoutError extends Error {
  constructor(command: string) {
    super(`Command timed out: ${command}`);
    this.name = "ProcessTimeoutError";
  }
}
export class ProcessOutputLimitError extends Error {
  constructor(command: string) {
    super(`Command output exceeded its capture limit: ${command}`);
    this.name = "ProcessOutputLimitError";
  }
}
export function isUnavailableTool(error: unknown): boolean {
  return (
    error instanceof ProcessExecutionError &&
    (error.reason === "missing" ||
      error.result.exitCode === 127 ||
      error.result.exitCode === 9009)
  );
}
export interface ProcessOptions {
  cwd?: string;
  stdin?: string;
  output: vscode.OutputChannel;
  token?: vscode.CancellationToken;
  env?: NodeJS.ProcessEnv;
  timeoutMs?: number;
  maxOutputBytes?: number;
  terminate?: () => Promise<void>;
}

function terminateTree(child: ChildProcess): void {
  if (!child.pid) return;
  if (process.platform === "win32") {
    const killer = spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
      windowsHide: true,
      stdio: "ignore",
    });
    killer.on("error", () => child.kill());
  } else {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      child.kill();
    }
  }
}

export async function runProcess(
  command: string,
  args: string[],
  options: ProcessOptions,
): Promise<ProcessResult> {
  if (!vscode.workspace.isTrusted)
    throw new Error("Python Project Creator requires a trusted workspace.");
  if (options.token?.isCancellationRequested) throw new ProcessCancelledError();
  const { cwd, stdin, output, token, env } = options;
  output.appendLine(`\n> ${formatCommand(command, args)}`);
  if (cwd) output.appendLine(`  cwd: ${cwd}`);
  const started = performance.now();
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env:
        process.platform === "win32"
          ? gitConfigEnvironment(env ?? process.env)
          : (env ?? process.env),
      shell: false,
      windowsHide: true,
      detached: process.platform !== "win32",
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "",
      stderr = "",
      bytes = 0,
      settled = false,
      stopping: Error | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = (error: Error) => {
      if (settled || stopping) return;
      stopping = error;
      output.appendLine(error.message);
      if (options.terminate) {
        // WSL must stop the Linux process group before its Windows transport is closed.
        const fallback = setTimeout(() => terminateTree(child), 5000);
        fallback.unref();
        void options
          .terminate()
          .catch((e) => output.appendLine(`Process cleanup: ${String(e)}`))
          .finally(() => {
            clearTimeout(fallback);
            if (!settled) terminateTree(child);
          });
      } else terminateTree(child);
    };
    const cancellation = token?.onCancellationRequested(() =>
      stop(new ProcessCancelledError()),
    );
    if (options.timeoutMs)
      timer = setTimeout(
        () => stop(new ProcessTimeoutError(command)),
        options.timeoutMs,
      );
    const cleanup = () => {
      settled = true;
      cancellation?.dispose();
      if (timer) clearTimeout(timer);
      output.appendLine(
        `  elapsed: ${Math.round(performance.now() - started)} ms`,
      );
    };
    const capture = (stream: "stdout" | "stderr", chunk: string) => {
      if (stopping) return;
      bytes += Buffer.byteLength(chunk);
      // Complete JSON/snapshots are either returned intact or rejected explicitly.
      if (bytes > (options.maxOutputBytes ?? 32 * 1024 * 1024)) {
        stop(new ProcessOutputLimitError(command));
        return;
      }
      if (stream === "stdout") stdout += chunk;
      else stderr += chunk;
      output.append(chunk);
    };
    child.stdout!.setEncoding("utf8");
    child.stderr!.setEncoding("utf8");
    child.stdout!.on("data", (chunk: string) => capture("stdout", chunk));
    child.stderr!.on("data", (chunk: string) => capture("stderr", chunk));
    child.on("error", (error: NodeJS.ErrnoException) => {
      if (settled) return;
      cleanup();
      reject(
        stopping ??
          new ProcessExecutionError(
            `Could not start '${command}': ${error.message}`,
            { stdout, stderr: stderr + error.message, exitCode: -1 },
            error.code === "ENOENT" ? "missing" : "exit",
          ),
      );
    });
    child.on("close", (code, signal) => {
      if (settled) return;
      cleanup();
      if (stopping || token?.isCancellationRequested) {
        reject(stopping ?? new ProcessCancelledError());
        return;
      }
      const result = { stdout, stderr, exitCode: code ?? -1 };
      if (code === 0) resolve(result);
      else
        reject(
          new ProcessExecutionError(
            `Command failed with exit code ${code ?? "unknown"}${signal ? ` (signal: ${signal})` : ""}: ${command}`,
            result,
          ),
        );
    });
    // A child that exits without reading input must not cause an unhandled EPIPE.
    child.stdin!.on("error", (error: NodeJS.ErrnoException) => {
      if (error.code !== "EPIPE") stop(error);
    });
    child.stdin!.end(stdin);
    if (token?.isCancellationRequested) stop(new ProcessCancelledError());
  });
}
function formatCommand(command: string, args: string[]): string {
  return [command, ...args]
    .map((part) => (/\s|"/.test(part) ? JSON.stringify(part) : part))
    .join(" ");
}
