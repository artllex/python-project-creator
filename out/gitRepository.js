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
exports.ensureGitAvailable = ensureGitAvailable;
exports.initializeGit = initializeGit;
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const vscode = __importStar(require("vscode"));
const collections_1 = require("./collections");
const processRunner_1 = require("./processRunner");
const processOutput_1 = require("./processOutput");
const wslRunner_1 = require("./wslRunner");
const GIT_PATH_MARKER = "__PPC_GIT_PATH__";
async function ensureGitAvailable(target, output, token) {
    const existing = target.kind === "windows"
        ? await findWindowsGit(output, token)
        : await findWslGit(target, output, token);
    if (existing) {
        return existing;
    }
    const location = target.kind === "windows"
        ? "Windows"
        : `WSL distribution ${target.distroName}`;
    const selection = await vscode.window.showWarningMessage(`Git repository creation was selected, but Git is not installed in ${location}.`, { modal: true }, "Install Git", "Continue without Git");
    if (selection === "Continue without Git") {
        output.appendLine("Git repository initialization was skipped.");
        return undefined;
    }
    if (selection !== "Install Git") {
        throw new Error("Git setup was cancelled.");
    }
    if (target.kind === "windows") {
        await installGitOnWindows(output, token);
        const installed = await findWindowsGit(output, token);
        if (!installed) {
            throw new Error("Git installation completed, but git.exe could not be located. " +
                "Restart VS Code and try again.");
        }
        return { ...installed, installedByCreator: true };
    }
    await installGitInWsl(target, output, token);
    const installed = await findWslGit(target, output, token);
    if (!installed) {
        throw new Error(`Git installation completed, but Git could not be located in ${target.distroName}.`);
    }
    return { ...installed, installedByCreator: true };
}
async function initializeGit(target, git, output, token) {
    if (target.kind === "windows") {
        await (0, processRunner_1.runProcess)(git.executable, ["init"], {
            cwd: target.projectPath,
            output,
            token,
        });
        return;
    }
    await (0, wslRunner_1.runWslScript)(target, 'set -euo pipefail\ngit_path="$1"\nproject_dir="$2"\ncd "$project_dir"\n"$git_path" init\n', [git.executable, target.linuxPath], output, token);
}
async function findWindowsGit(output, token) {
    const candidates = ["git"];
    const programFiles = process.env.ProgramFiles;
    const programFilesX86 = process.env["ProgramFiles(x86)"];
    const localAppData = process.env.LOCALAPPDATA;
    if (programFiles) {
        candidates.push((0, node_path_1.join)(programFiles, "Git", "cmd", "git.exe"));
    }
    if (programFilesX86) {
        candidates.push((0, node_path_1.join)(programFilesX86, "Git", "cmd", "git.exe"));
    }
    if (localAppData) {
        candidates.push((0, node_path_1.join)(localAppData, "Programs", "Git", "cmd", "git.exe"));
    }
    for (const candidate of (0, collections_1.unique)(candidates)) {
        if (candidate !== "git" && !(0, node_fs_1.existsSync)(candidate)) {
            continue;
        }
        try {
            await (0, processRunner_1.runProcess)(candidate, ["--version"], { output, token });
            return { executable: candidate, installedByCreator: false };
        }
        catch (error) {
            if (error instanceof processRunner_1.ProcessExecutionError) {
                continue;
            }
            throw error;
        }
    }
    return undefined;
}
async function findWslGit(target, output, token) {
    const script = String.raw `set -euo pipefail
git_path="$(command -v git)"
"$git_path" --version >&2
printf '${GIT_PATH_MARKER}%s\n' "$git_path"
`;
    try {
        const result = await (0, wslRunner_1.runWslScript)(target, script, [], output, token);
        return {
            executable: (0, processOutput_1.markerPayload)(result.stdout, GIT_PATH_MARKER),
            installedByCreator: false,
        };
    }
    catch (error) {
        if (error instanceof processRunner_1.ProcessExecutionError) {
            return undefined;
        }
        throw error;
    }
}
async function installGitOnWindows(output, token) {
    try {
        await (0, processRunner_1.runProcess)("winget", ["--version"], { output, token });
    }
    catch (error) {
        if (error instanceof processRunner_1.ProcessExecutionError) {
            throw new Error("Automatic Git installation on Windows requires winget. " +
                "Install Git manually or make winget available, then run the creator again.");
        }
        throw error;
    }
    await (0, processRunner_1.runProcess)("winget", [
        "install",
        "--id",
        "Git.Git",
        "--exact",
        "--source",
        "winget",
        "--accept-package-agreements",
        "--accept-source-agreements",
        "--silent",
    ], { output, token });
}
async function installGitInWsl(target, output, token) {
    const script = String.raw `set -euo pipefail
if command -v apt-get >/dev/null 2>&1; then
  apt-get update
  DEBIAN_FRONTEND=noninteractive apt-get install -y git
elif command -v dnf >/dev/null 2>&1; then
  dnf install -y git
elif command -v yum >/dev/null 2>&1; then
  yum install -y git
elif command -v zypper >/dev/null 2>&1; then
  zypper --non-interactive install git
elif command -v pacman >/dev/null 2>&1; then
  pacman -Sy --noconfirm git
elif command -v apk >/dev/null 2>&1; then
  apk add --no-cache git
else
  echo "No supported package manager was found in this WSL distribution." >&2
  exit 1
fi
`;
    await (0, wslRunner_1.runWslScriptAsRoot)(target, script, [], output, token);
}
//# sourceMappingURL=gitRepository.js.map