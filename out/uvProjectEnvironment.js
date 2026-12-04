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
exports.createUvProjectEnvironment = createUvProjectEnvironment;
const vscode = __importStar(require("vscode"));
const workspaceFs_1 = require("./workspaceFs");
const processRunner_1 = require("./processRunner");
const wslRunner_1 = require("./wslRunner");
async function createUvProjectEnvironment(options, target, runtime, output, token) {
    const run = async (args) => target.kind === "windows"
        ? (0, processRunner_1.runProcess)(runtime.uvExecutable, args, { cwd: target.projectPath, output, token })
        : (0, wslRunner_1.runWslScript)(target, 'set -euo pipefail\ncd "$1"\nshift\nexec "$@"\n', [target.linuxPath, runtime.uvExecutable, ...args], output, token);
    if (!(await (0, workspaceFs_1.uriExists)(vscode.Uri.joinPath(target.projectUri, ".venv"))))
        await run(["venv", "--python", runtime.executable, ".venv"]);
    await run(["lock", "--python", runtime.executable]);
    if (options.actions.installPackages)
        await run(["sync", "--locked", "--python", runtime.executable]);
    const code = "import sys; print('.'.join(map(str, sys.version_info[:3])))";
    const result = target.kind === "windows"
        ? await (0, processRunner_1.runProcess)(target.projectPath + "\\.venv\\Scripts\\python.exe", ["-c", code], { output, token })
        : await (0, wslRunner_1.runWslScript)(target, 'set -euo pipefail\n"$1/.venv/bin/python" -c "$2"\n', [target.linuxPath, code], output, token);
    if (result.stdout.trim() !== runtime.resolvedVersion)
        throw new Error("uv environment Python version differs from the resolved interpreter.");
}
//# sourceMappingURL=uvProjectEnvironment.js.map