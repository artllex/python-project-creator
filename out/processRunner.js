"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProcessOutputLimitError = exports.ProcessTimeoutError = exports.ProcessCancelledError = exports.ProcessExecutionError = void 0;
exports.isUnavailableTool = isUnavailableTool;
exports.runProcess = runProcess;
const gitConfigEnvironment_1 = require("./gitConfigEnvironment");
const node_child_process_1 = require("node:child_process");
const node_perf_hooks_1 = require("node:perf_hooks");
const vscode = __importStar(require("vscode"));
class ProcessExecutionError extends Error {
    result;
    reason;
    constructor(message, result, reason = "exit") {
        super(message);
        this.result = result;
        this.reason = reason;
        this.name = "ProcessExecutionError";
    }
}
exports.ProcessExecutionError = ProcessExecutionError;
class ProcessCancelledError extends Error {
    constructor() {
        super("Project creation was cancelled.");
        this.name = "ProcessCancelledError";
    }
}
exports.ProcessCancelledError = ProcessCancelledError;
class ProcessTimeoutError extends Error {
    constructor(command) {
        super(`Command timed out: ${command}`);
        this.name = "ProcessTimeoutError";
    }
}
exports.ProcessTimeoutError = ProcessTimeoutError;
class ProcessOutputLimitError extends Error {
    constructor(command) {
        super(`Command output exceeded its capture limit: ${command}`);
        this.name = "ProcessOutputLimitError";
    }
}
exports.ProcessOutputLimitError = ProcessOutputLimitError;
function isUnavailableTool(error) {
    return (error instanceof ProcessExecutionError &&
        (error.reason === "missing" ||
            error.result.exitCode === 127 ||
            error.result.exitCode === 9009));
}
function terminateTree(child) {
    if (!child.pid)
        return;
    if (process.platform === "win32") {
        const killer = (0, node_child_process_1.spawn)("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
            windowsHide: true,
            stdio: "ignore",
        });
        killer.on("error", () => child.kill());
    }
    else {
        try {
            process.kill(-child.pid, "SIGKILL");
        }
        catch {
            child.kill();
        }
    }
}
async function runProcess(command, args, options) {
    if (!vscode.workspace.isTrusted)
        throw new Error("Python Project Creator requires a trusted workspace.");
    if (options.token?.isCancellationRequested)
        throw new ProcessCancelledError();
    const { cwd, stdin, output, token, env } = options;
    output.appendLine(`\n> ${formatCommand(command, args)}`);
    if (cwd)
        output.appendLine(`  cwd: ${cwd}`);
    const started = node_perf_hooks_1.performance.now();
    return new Promise((resolve, reject) => {
        const child = (0, node_child_process_1.spawn)(command, args, {
            cwd,
            env: process.platform === "win32"
                ? (0, gitConfigEnvironment_1.gitConfigEnvironment)(env ?? process.env)
                : (env ?? process.env),
            shell: false,
            windowsHide: true,
            detached: process.platform !== "win32",
            stdio: ["pipe", "pipe", "pipe"],
        });
        let stdout = "", stderr = "", bytes = 0, settled = false, stopping;
        let timer;
        const stop = (error) => {
            if (settled || stopping)
                return;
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
                    if (!settled)
                        terminateTree(child);
                });
            }
            else
                terminateTree(child);
        };
        const cancellation = token?.onCancellationRequested(() => stop(new ProcessCancelledError()));
        if (options.timeoutMs)
            timer = setTimeout(() => stop(new ProcessTimeoutError(command)), options.timeoutMs);
        const cleanup = () => {
            settled = true;
            cancellation?.dispose();
            if (timer)
                clearTimeout(timer);
            output.appendLine(`  elapsed: ${Math.round(node_perf_hooks_1.performance.now() - started)} ms`);
        };
        const capture = (stream, chunk) => {
            if (stopping)
                return;
            bytes += Buffer.byteLength(chunk);
            // Complete JSON/snapshots are either returned intact or rejected explicitly.
            if (bytes > (options.maxOutputBytes ?? 32 * 1024 * 1024)) {
                stop(new ProcessOutputLimitError(command));
                return;
            }
            if (stream === "stdout")
                stdout += chunk;
            else
                stderr += chunk;
            output.append(chunk);
        };
        child.stdout.setEncoding("utf8");
        child.stderr.setEncoding("utf8");
        child.stdout.on("data", (chunk) => capture("stdout", chunk));
        child.stderr.on("data", (chunk) => capture("stderr", chunk));
        child.on("error", (error) => {
            if (settled)
                return;
            cleanup();
            reject(stopping ??
                new ProcessExecutionError(`Could not start '${command}': ${error.message}`, { stdout, stderr: stderr + error.message, exitCode: -1 }, error.code === "ENOENT" ? "missing" : "exit"));
        });
        child.on("close", (code, signal) => {
            if (settled)
                return;
            cleanup();
            if (stopping || token?.isCancellationRequested) {
                reject(stopping ?? new ProcessCancelledError());
                return;
            }
            const result = { stdout, stderr, exitCode: code ?? -1 };
            if (code === 0)
                resolve(result);
            else
                reject(new ProcessExecutionError(`Command failed with exit code ${code ?? "unknown"}${signal ? ` (signal: ${signal})` : ""}: ${command}`, result));
        });
        // A child that exits without reading input must not cause an unhandled EPIPE.
        child.stdin.on("error", (error) => {
            if (error.code !== "EPIPE")
                stop(error);
        });
        child.stdin.end(stdin);
        if (token?.isCancellationRequested)
            stop(new ProcessCancelledError());
    });
}
function formatCommand(command, args) {
    return [command, ...args]
        .map((part) => (/\s|"/.test(part) ? JSON.stringify(part) : part))
        .join(" ");
}
//# sourceMappingURL=processRunner.js.map