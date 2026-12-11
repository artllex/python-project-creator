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
const wizardNavigation_1 = require("./wizardNavigation");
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
    const picker = vscode.window.createQuickPick();
    picker.title = title;
    picker.placeholder =
        target.kind === "windows"
            ? "Type or paste the full executable path, then press Enter"
            : "Type or paste the Linux executable path, then press Enter";
    picker.ignoreFocusOut = true;
    picker.items = [
        ...(target.kind === "windows"
            ? [
                {
                    label: "Browse…",
                    description: "Select the executable file",
                    action: "browse",
                    alwaysShow: true,
                },
            ]
            : []),
        ...known.map((path) => ({
            label: path,
            description: "Detected installation",
            path,
            action: "known",
        })),
    ];
    const selected = await new Promise((resolve) => {
        let done = false;
        const finish = (value) => {
            if (done)
                return;
            done = true;
            resolve(value);
            picker.dispose();
        };
        picker.onDidHide(() => finish(undefined));
        picker.onDidAccept(() => {
            const value = picker.value.trim().replace(/^"(.*)"$/, "$1");
            if (value) {
                const valid = target.kind === "windows"
                    ? node_path_1.win32.isAbsolute(value)
                    : node_path_1.posix.isAbsolute(value);
                if (!valid) {
                    picker.title = title + " — enter a full path";
                    return;
                }
                finish({ path: value });
                return;
            }
            const item = picker.selectedItems[0];
            if (item)
                finish(item);
        });
        picker.show();
    });
    if (!selected)
        return undefined;
    if (selected.action !== "browse")
        return selected.path;
    const files = await (0, wizardNavigation_1.openDialog)({
        title,
        canSelectFiles: true,
        canSelectFolders: false,
        canSelectMany: false,
        openLabel: "Select executable",
        filters: { Executables: ["exe"] },
    });
    return files?.[0]?.fsPath;
}
//# sourceMappingURL=executablePicker.js.map