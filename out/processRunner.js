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
exports.ProcessExecutionError = void 0;
exports.runProcess = runProcess;
const node_child_process_1 = require("node:child_process");
const vscode = __importStar(require("vscode"));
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
    if (!vscode.workspace.isTrusted)
        throw new Error("Python Project Creator requires a trusted workspace.");
    if (options.token?.isCancellationRequested)
        throw new Error("Project creation was cancelled.");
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