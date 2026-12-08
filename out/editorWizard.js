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
exports.chooseProjectSetup = chooseProjectSetup;
const vscode = __importStar(require("vscode"));
async function chooseProjectSetup(_last) {
    const section = (label) => ({
        label,
        kind: vscode.QuickPickItemKind.Separator,
    });
    const item = (key, label, detail, picked = true) => ({ key, label, detail, picked });
    const items = [
        section("Project actions"),
        item("initializeGit", "Initialize Git repository", "Create local version history."),
        item("installPackages", "Install packages now", "Install dependencies using the selected project manager."),
        item("openInVscode", "Open project in a new VS Code window", "Open the generated folder after setup."),
        item("extensions", "Install missing extensions", "Install only recommendations for selected project features; unchecked saves recommendations only."),
        section("On save"),
        item("formatOnSave", "Format on save", "Format Python, documents, configuration and web files on Ctrl+S; Quarto when selected."),
        item("fixOnSave", "Fix on save", "Apply Ruff fixes and organize Python imports on Ctrl+S when Ruff is selected; independent of formatting."),
        section("Development in VS Code"),
        item("tasks", "VS Code tasks", "Ready-to-run tests, lint and formatting checks in Terminal > Run Task."),
        item("debug", "Python debugging", "Run the current Python file with F5 and stop at breakpoints."),
    ];
    const selected = await vscode.window.showQuickPick(items, {
        title: "Python Project Creator — Step 6: Project setup",
        placeHolder: "Select project actions and optional editor features",
        canPickMany: true,
        ignoreFocusOut: true,
        matchOnDetail: true,
    });
    if (!selected)
        return undefined;
    const keys = new Set(selected.map((entry) => entry.key));
    return {
        actions: {
            initializeGit: keys.has("initializeGit"),
            installPackages: keys.has("installPackages"),
            openInVscode: keys.has("openInVscode"),
        },
        editor: {
            formatOnSave: keys.has("formatOnSave") ? "format" : "off",
            fixOnSave: keys.has("fixOnSave"),
            documents: true,
            web: true,
            tasks: keys.has("tasks"),
            debug: keys.has("debug"),
            typeChecking: true,
            extensions: keys.has("extensions") ? "install" : "recommend",
        },
    };
}
//# sourceMappingURL=editorWizard.js.map