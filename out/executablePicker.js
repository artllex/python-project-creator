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
exports.condaCandidates = condaCandidates;
exports.chooseExecutable = chooseExecutable;
const vscode = __importStar(require("vscode"));
const node_os_1 = require("node:os");
const node_path_1 = require("node:path");
const node_fs_1 = require("node:fs");
function condaCandidates() {
    const home = (0, node_os_1.homedir)(), local = process.env.LOCALAPPDATA ?? (0, node_path_1.join)(home, "AppData", "Local");
    const configured = vscode.workspace
        .getConfiguration("python")
        .get("condaPath");
    return [
        ...new Set([
            process.env.CONDA_EXE,
            configured,
            ...[home, (0, node_path_1.join)(local, "Programs"), local, "C:/ProgramData"].flatMap((root) => ["miniforge3", "miniconda3", "anaconda3"].map((name) => (0, node_path_1.join)(root, name, "Scripts", "conda.exe"))),
            (0, node_path_1.join)(__dirname, "..", ".runtime-tests", "miniforge", "Scripts", "conda.exe"),
        ].filter((value) => Boolean(value))),
    ].filter((path) => (0, node_fs_1.existsSync)(path));
}
async function chooseExecutable(target, title, known = []) {
    const selected = await vscode.window.showQuickPick([
        ...known.map((path) => ({
            label: path,
            description: "Detected installation",
            path,
            action: "known",
        })),
        ...(target.kind === "windows"
            ? [
                {
                    label: "Browse…",
                    description: "Select the executable file",
                    action: "browse",
                    path: "",
                },
            ]
            : []),
        {
            label: "Enter full path…",
            description: target.kind === "wsl"
                ? `Linux path in ${target.distroName}`
                : "Type or paste a path",
            action: "type",
            path: "",
        },
    ], {
        title,
        ignoreFocusOut: true,
        placeHolder: "Choose an installation or locate its executable",
    });
    if (!selected)
        return undefined;
    if (selected.action === "known")
        return selected.path;
    if (selected.action === "browse") {
        const files = await vscode.window.showOpenDialog({
            title,
            canSelectFiles: true,
            canSelectFolders: false,
            canSelectMany: false,
            openLabel: "Select executable",
            filters: { Executables: ["exe"] },
        });
        return files?.[0]?.fsPath;
    }
    return (await vscode.window.showInputBox({
        title,
        prompt: "Full executable path in the target environment",
        ignoreFocusOut: true,
        validateInput: (value) => (target.kind === "windows"
            ? node_path_1.win32.isAbsolute(value.trim())
            : node_path_1.posix.isAbsolute(value.trim()))
            ? undefined
            : "Enter the full path in the target environment.",
    }))?.trim();
}
//# sourceMappingURL=executablePicker.js.map