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
exports.projectPath = exports.environmentFolder = exports.runPrefix = exports.managerLabel = exports.managers = void 0;
exports.environmentPython = environmentPython;
exports.runTarget = runTarget;
exports.ensureTool = ensureTool;
exports.runProjectTool = runProjectTool;
const executablePicker_1 = require("./executablePicker");
const vscode = __importStar(require("vscode"));
const node_os_1 = require("node:os");
const node_path_1 = require("node:path");
const processRunner_1 = require("./processRunner");
const wslRunner_1 = require("./wslRunner");
const directToolInstaller_1 = require("./directToolInstaller");
const toolInstallation_1 = require("./toolInstallation");
const uvRuntime_1 = require("./uvRuntime");
const managerPolicy_1 = require("./managerPolicy");
var managerPolicy_2 = require("./managerPolicy");
Object.defineProperty(exports, "managers", { enumerable: true, get: function () { return managerPolicy_2.managers; } });
Object.defineProperty(exports, "managerLabel", { enumerable: true, get: function () { return managerPolicy_2.managerLabel; } });
Object.defineProperty(exports, "runPrefix", { enumerable: true, get: function () { return managerPolicy_2.runPrefix; } });
Object.defineProperty(exports, "environmentFolder", { enumerable: true, get: function () { return managerPolicy_2.environmentFolder; } });
const projectPath = (target) => target.kind === "windows" ? target.projectPath : target.linuxPath;
exports.projectPath = projectPath;
function environmentPython(target, manager) {
    return target.kind === "windows"
        ? (0, node_path_1.join)(target.projectPath, (0, managerPolicy_1.environmentFolder)(manager), ...(manager === "conda" ? [] : ["Scripts"]), "python.exe")
        : `${target.linuxPath}/${(0, managerPolicy_1.environmentFolder)(manager)}/bin/python`;
}
async function runTarget(target, command, args, output, token, cwd, env = {}, timeoutMs) {
    if (target.kind === "windows")
        return (0, processRunner_1.runProcess)(command, args, {
            cwd,
            output,
            token,
            env: { ...process.env, ...env },
            timeoutMs,
        });
    return (0, wslRunner_1.runWslScript)(target, 'set -euo pipefail\nexport PATH="$HOME/.local/bin:$PATH"\ncwd="$1"; shift\nif [ -n "$cwd" ]; then cd "$cwd"; fi\nexec env "$@"\n', [
        cwd ?? "",
        ...Object.entries(env).map(([key, value]) => `${key}=${value}`),
        command,
        ...args,
    ], output, token, timeoutMs);
}
const selectedToolPaths = new Map();
async function ensureTool(id, target, output, token) {
    if (id === "uv")
        return (0, uvRuntime_1.ensureUvAvailable)(target, output, token);
    const verify = async (executable) => {
        const version = await runTarget(target, executable, ["--version"], output, token, undefined, {}, 15_000);
        (0, managerPolicy_1.assertToolVersion)(id, version.stdout + version.stderr);
    };
    const key = target.kind === "windows"
        ? `windows.${id}`
        : `wsl.${target.distroName}.${id}`;
    const configured = vscode.workspace
        .getConfiguration?.("pythonProjectCreator")
        .get("toolPaths", {})[key];
    if (configured) {
        await verify(configured);
        return configured;
    }
    const remembered = selectedToolPaths.get(key);
    if (remembered) {
        try {
            await verify(remembered);
            return remembered;
        }
        catch (error) {
            if (!(0, processRunner_1.isUnavailableTool)(error))
                throw error;
            selectedToolPaths.delete(key);
        }
    }
    if (target.kind === "wsl" && id !== "conda") {
        try {
            const found = await (0, wslRunner_1.runWslScript)(target, 'set -euo pipefail\ncase "$1" in hatch) printf "%s/.local/bin/hatch" "$HOME";; *) printf "%s/.local/share/python-project-creator/tools/%s/bin/%s" "$HOME" "$1" "$1";; esac\n', [id], output, token);
            const executable = found.stdout.trim();
            await verify(executable);
            return executable;
        }
        catch (error) {
            if (!(0, processRunner_1.isUnavailableTool)(error))
                throw error;
        }
    }
    const candidates = [
        id,
        ...(target.kind === "windows" ? [(0, directToolInstaller_1.windowsDirectToolPath)(id)] : []),
        ...(target.kind === "windows"
            ? [(0, node_path_1.join)((0, node_os_1.homedir)(), ".local", "bin", `${id}.exe`)]
            : []),
    ].filter((value) => Boolean(value));
    for (const candidate of candidates) {
        try {
            await verify(candidate);
            return candidate;
        }
        catch (error) {
            if (!(0, processRunner_1.isUnavailableTool)(error))
                throw error;
        }
    }
    const mode = (0, toolInstallation_1.toolInstallationMode)();
    const directLabel = `Install ${(0, managerPolicy_1.managerLabel)(id)} directly`;
    const choice = await vscode.window.showWarningMessage(`${(0, managerPolicy_1.managerLabel)(id)} is required in ${target.kind === "windows" ? "Windows" : target.distroName}.`, { modal: true }, ...(id === "conda"
        ? ["Select executable"]
        : mode === "direct"
            ? [directLabel, "Select executable"]
            : ["Install with uv", "Select executable"]));
    if (choice === directLabel && id !== "conda") {
        const installed = await (0, directToolInstaller_1.installDirectTool)(id, target, output, token);
        await verify(installed);
        selectedToolPaths.set(key, installed);
        return installed;
    }
    if (choice === "Select executable") {
        const executable = id === "conda"
            ? await (0, executablePicker_1.chooseExecutable)(target, "Conda executable", target.kind === "windows" ? (0, executablePicker_1.condaCandidates)() : [])
            : await vscode.window.showInputBox({
                title: `${(0, managerPolicy_1.managerLabel)(id)} executable`,
                prompt: "Full path in the target environment",
                ignoreFocusOut: true,
            });
        if (!executable?.trim())
            throw new Error("Tool selection cancelled.");
        await verify(executable.trim());
        selectedToolPaths.set(key, executable.trim());
        return executable.trim();
    }
    if (choice !== "Install with uv" || id === "conda")
        throw new Error(`${(0, managerPolicy_1.managerLabel)(id)} is unavailable. Install it or configure pythonProjectCreator.toolPaths, then retry. No project environment was replaced.`);
    const uv = await (0, uvRuntime_1.ensureUvAvailable)(target, output, token);
    await runTarget(target, uv, ["tool", "install", id], output, token);
    const result = await runTarget(target, uv, ["tool", "dir", "--bin"], output, token);
    const bin = result.stdout.trim().split(/\r?\n/).at(-1);
    const installed = target.kind === "windows" ? (0, node_path_1.join)(bin, `${id}.exe`) : `${bin}/${id}`;
    await verify(installed);
    selectedToolPaths.set(key, installed);
    return installed;
}
async function runProjectTool(manager, executable, target, args, output, token) {
    return runTarget(target, executable, manager === "conda"
        ? [
            "run",
            "--no-capture-output",
            "--prefix",
            `${(0, exports.projectPath)(target)}/.conda`,
            ...args,
        ]
        : ["run", ...args], output, token, (0, exports.projectPath)(target));
}
//# sourceMappingURL=tooling.js.map