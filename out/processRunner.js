"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProcessExecutionError = void 0;
exports.runProcess = runProcess;
const node_child_process_1 = require("node:child_process");
class ProcessExecutionError extends Error {
    result;
    constructor(message, result) {
        super(message);
        this.result = result;
        this.name = "ProcessExecutionError";
    }
}
exports.ProcessExecutionError = ProcessExecutionError;
async function runProcess(command, args, options) {
    const { cwd, stdin, output, token, env } = options;
    output.appendLine(`\n> ${formatCommand(command, args)}`);
    if (cwd) {
        output.appendLine(`  cwd: ${cwd}`);
    }
    return new Promise((resolve, reject) => {
        const child = (0, node_child_process_1.spawn)(command, args, {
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
        child.stdout.on("data", (chunk) => {
            stdout += chunk;
            output.append(chunk);
        });
        child.stderr.on("data", (chunk) => {
            stderr += chunk;
            output.append(chunk);
        });
        child.on("error", (error) => {
            settled = true;
            cancellation?.dispose();
            const result = {
                stdout,
                stderr: `${stderr}${error.message}`,
                exitCode: -1,
            };
            reject(new ProcessExecutionError(`Could not start '${command}'. Ensure it is installed and available in PATH.`, result));
        });
        child.on("close", (code, signal) => {
            if (settled) {
                return;
            }
            settled = true;
            cancellation?.dispose();
            const result = {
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
            reject(new ProcessExecutionError(`Command failed with exit code ${code ?? "unknown"}${signalText}: ${command}`, result));
        });
        if (stdin !== undefined) {
            child.stdin.write(stdin);
        }
        child.stdin.end();
    });
}
function formatCommand(command, args) {
    return [command, ...args]
        .map((part) => (/\s|"/.test(part) ? JSON.stringify(part) : part))
        .join(" ");
}
//# sourceMappingURL=processRunner.js.map