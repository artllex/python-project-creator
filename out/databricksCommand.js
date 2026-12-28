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
exports.configureDatabricksCommand = configureDatabricksCommand;
const vscode = __importStar(require("vscode"));
const projectAdoption_1 = require("./projectAdoption");
const workspaceFs_1 = require("./workspaceFs");
const guideOwnership_1 = require("./guideOwnership");
const filePlan_1 = require("./filePlan");
const moduleAdditionWizard_1 = require("./moduleAdditionWizard");
const platform_1 = require("./platform");
const databricksFiles_1 = require("./databricksFiles");
const databricksWizard_1 = require("./databricksWizard");
const guideContent_1 = require("./guideContent");
const commandUi_1 = require("./commandUi");
// Works for company repositories without adopting their package manager or creator manifest.
async function configureDatabricksCommand(output, context) {
    try {
        if (!vscode.workspace.isTrusted)
            throw new Error("Trust the workspace before configuring Databricks.");
        const folder = await (0, moduleAdditionWizard_1.chooseWorkspaceFolder)();
        if (!folder)
            return;
        (0, platform_1.createProjectTarget)(folder.uri);
        const options = await (0, databricksWizard_1.chooseDatabricksOptions)(folder.name, false, await (0, workspaceFs_1.uriExists)(vscode.Uri.joinPath(folder.uri, "databricks.yml")), context);
        if (!options)
            return;
        const io = new filePlan_1.ProjectFilePlan();
        const manifestUri = vscode.Uri.joinPath(folder.uri, ".python-project-creator.json");
        const manifest = (await io.uriExists(manifestUri))
            ? (0, projectAdoption_1.parseManifest)(await io.readText(manifestUri))
            : undefined;
        const packageName = manifest?.packageName ?? "ppc_databricks_example";
        const result = await (0, databricksFiles_1.planDatabricksFiles)(folder.uri, folder.name, packageName, options, io);
        if (manifest && !manifest.modules.includes("databricks"))
            await io.writeText(manifestUri, JSON.stringify({
                ...JSON.parse(await io.readText(manifestUri)),
                modules: [...manifest.modules, "databricks"],
            }, null, 2) + "\n");
        const guideUri = vscode.Uri.joinPath(folder.uri, "docs", "guides", "capabilities", "databricks.md");
        await io.createDirectory(vscode.Uri.joinPath(folder.uri, "docs", "guides", "capabilities"));
        if (!(await io.uriExists(guideUri))) {
            const content = (0, guideContent_1.renderGuide)("databricks", {
                projectName: folder.name,
                packageName,
                pythonVersion: manifest?.pythonRequested ?? "See your project configuration",
                projectManager: manifest?.projectManager ?? "uv",
                pythonProvider: manifest?.pythonProvider ?? "existing",
            });
            await io.writeText(guideUri, content);
            const ownership = await guideOwnership_1.GuideOwnership.load(folder.uri, io);
            ownership.record("capabilities/databricks.md", content);
            await ownership.save();
        }
        const readmeUri = vscode.Uri.joinPath(folder.uri, "README.md");
        const readme = (await io.uriExists(readmeUri))
            ? await io.readText(readmeUri)
            : "";
        const guidePath = "docs/guides/capabilities/databricks.md";
        if (!readme.includes(guidePath))
            await io.writeText(readmeUri, readme.trimEnd() +
                `\n\n## Databricks\n\nStart here: [Databricks guide](${guidePath}).\n`);
        await io.apply();
        const summary = [
            result.preservedBundle
                ? "Existing databricks.yml preserved."
                : "Development bundle configuration created.",
            options.examples
                ? result.examplesWritten
                    ? "Notebook, Python example and tests prepared."
                    : "Existing example files preserved; no example files replaced."
                : "Existing project structure retained.",
            "Review sync exclusions and Python environment settings, then connect using the official Databricks extension.",
        ].join(" ");
        output.appendLine(summary);
        await vscode.window
            .showInformationMessage(summary, "Open guide")
            .then(async (choice) => {
            if (choice === "Open guide")
                await vscode.window.showTextDocument(guideUri);
        });
    }
    catch (error) {
        await (0, commandUi_1.showCommandError)(output, "Could not configure Databricks", error);
    }
}
//# sourceMappingURL=databricksCommand.js.map