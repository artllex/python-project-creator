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
exports.choosePythonProvider = choosePythonProvider;
const vscode = __importStar(require("vscode"));
const tooling_1 = require("./tooling");
const pythonProviders_1 = require("./pythonProviders");
async function choosePythonProvider(manager, target, last) {
    const items = [
        ...tooling_1.managers.map((id) => ({
            label: (0, tooling_1.managerLabel)(id),
            id: id,
            description: id === "conda"
                ? "Used for both Python and project management; skips the next manager question"
                : id === "poetry"
                    ? "Download Python (Poetry marks this feature experimental)"
                    : "Download and manage Python versions",
        })),
        {
            label: "Existing Python",
            id: "existing",
            description: "Use an interpreter already installed in the target environment",
        },
    ];
    items.sort((a, b) => (a.id === last ? -1 : b.id === last ? 1 : 0));
    const selected = await vscode.window.showQuickPick(items, {
        title: "Python Project Creator — Step 4: Python manager",
        placeHolder: "Who installs or supplies the Python interpreter?",
        ignoreFocusOut: true,
    });
    if (!selected)
        return undefined;
    if (manager && (selected.id === "conda" || manager === "conda")) {
        if (selected.id !== "conda" || manager !== "conda") {
            const choice = await vscode.window.showWarningMessage("Conda must manage both Python and the project environment. Use Conda for both?", { modal: true }, "Use Conda for both");
            if (choice !== "Use Conda for both")
                return undefined;
        }
        return { provider: "conda", manager: "conda" };
    }
    if (selected.id === "existing") {
        const executable = await vscode.window.showInputBox({
            title: "Existing Python interpreter",
            prompt: `Full interpreter path in ${target.kind === "windows" ? "Windows" : target.distroName}`,
            ignoreFocusOut: true,
            validateInput: (value) => (0, pythonProviders_1.isInterpreterPath)(value.trim(), target)
                ? undefined
                : "Enter the full path in the target environment.",
        });
        if (!executable?.trim())
            return undefined;
        return { provider: "existing", manager: manager ?? "uv", executable: executable.trim() };
    }
    return { provider: selected.id, manager: manager ?? "uv" };
}
//# sourceMappingURL=pythonManagerWizard.js.map