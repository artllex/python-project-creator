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
exports.chooseDatabricksOptions = chooseDatabricksOptions;
const vscode = __importStar(require("vscode"));
const databricksFiles_1 = require("./databricksFiles");
async function chooseDatabricksOptions(projectName, newProject, existingBundle = false) {
    const example = await vscode.window.showQuickPick([
        {
            label: newProject
                ? "Start with a notebook and Python code"
                : "Use the existing project structure",
            examples: newProject,
            detail: newProject
                ? "Add a notebook calling src/ and a small unit test. No Spark or Connect packages are installed."
                : "Keep existing code and notebooks; add only missing configuration and a guide.",
        },
        {
            label: newProject
                ? "Configuration and guide only"
                : "Add a notebook and Python example",
            examples: !newProject,
            detail: "Existing files are preserved. Authentication and compute are configured in the official Databricks extension.",
        },
    ], { title: "Databricks: How will you work?", ignoreFocusOut: true });
    if (!example)
        return undefined;
    const defaults = (0, databricksFiles_1.defaultDatabricksOptions)(projectName);
    if (existingBundle)
        return { ...defaults, examples: example.examples };
    const bundleName = await vscode.window.showInputBox({
        title: "Databricks: Bundle name",
        prompt: "Used only when databricks.yml does not already exist. Existing configuration is preserved.",
        value: defaults.bundleName,
        validateInput: databricksFiles_1.validateDatabricksName,
        ignoreFocusOut: true,
    });
    if (bundleName === undefined)
        return undefined;
    const workspaceHost = await vscode.window.showInputBox({
        title: "Databricks: Workspace URL (optional)",
        prompt: "Leave empty to choose the workspace in the official extension. Enter no tokens or credentials.",
        value: "",
        placeHolder: "https://your-workspace-host",
        validateInput: databricksFiles_1.validateWorkspaceHost,
        ignoreFocusOut: true,
    });
    if (workspaceHost === undefined)
        return undefined;
    return {
        ...defaults,
        bundleName,
        workspaceHost: workspaceHost || undefined,
        examples: example.examples,
    };
}
//# sourceMappingURL=databricksWizard.js.map