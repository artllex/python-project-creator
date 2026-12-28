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
exports.getPlannedProjectTarget = getPlannedProjectTarget;
exports.assertProjectTargetAvailable = assertProjectTargetAvailable;
exports.createProjectFiles = createProjectFiles;
const templateExample_1 = require("./templateExample");
const editorTasks_1 = require("./editorTasks");
const moduleAssets_1 = require("./moduleAssets");
const filePlan_1 = require("./filePlan");
const node_crypto_1 = require("node:crypto");
const vscode = __importStar(require("vscode"));
const collections_1 = require("./collections");
const moduleGraph_1 = require("./moduleGraph");
const platform_1 = require("./platform");
const projectDocumentation_1 = require("./projectDocumentation");
const workspaceFs_1 = require("./workspaceFs");
const render_1 = require("./render");
function getPlannedProjectTarget(options) {
    return (0, platform_1.createProjectTarget)(vscode.Uri.joinPath(options.parentUri, options.projectName));
}
async function assertProjectTargetAvailable(target) {
    if (await (0, workspaceFs_1.uriExists)(target.projectUri)) {
        throw new Error(`The target folder already exists: ${target.projectUri.fsPath}`);
    }
}
async function createProjectFiles(options, resolvedPythonVersion, quarto) {
    const target = getPlannedProjectTarget(options);
    await assertProjectTargetAvailable(target);
    const stagingUri = vscode.Uri.joinPath(options.parentUri, `.python-project-creator-${(0, node_crypto_1.randomUUID)()}`);
    try {
        await writeProject(stagingUri, options, target, resolvedPythonVersion, quarto);
        await vscode.workspace.fs.rename(stagingUri, target.projectUri, {
            overwrite: false,
        });
        return target;
    }
    catch (error) {
        await (0, workspaceFs_1.deleteIfExists)(stagingUri);
        throw error;
    }
}
async function writeProject(rootUri, options, target, resolvedPythonVersion, quarto) {
    const packageUri = vscode.Uri.joinPath(rootUri, "src", options.packageName);
    const vscodeUri = vscode.Uri.joinPath(rootUri, ".vscode");
    await vscode.workspace.fs.createDirectory(packageUri);
    await vscode.workspace.fs.createDirectory(vscodeUri);
    const folders = (0, collections_1.unique)([
        ...options.template.folders,
        ...options.modules.flatMap((module) => module.folders),
    ]);
    for (const folder of folders) {
        validateRelativeFolder(folder);
        const folderUri = vscode.Uri.joinPath(rootUri, ...folder.split("/"));
        await vscode.workspace.fs.createDirectory(folderUri);
        await (0, workspaceFs_1.writeText)(vscode.Uri.joinPath(folderUri, ".gitkeep"), "");
    }
    const writes = [
        (0, workspaceFs_1.writeText)(vscode.Uri.joinPath(rootUri, "README.md"), (0, render_1.renderReadme)(options, resolvedPythonVersion)),
        (0, workspaceFs_1.writeText)(vscode.Uri.joinPath(rootUri, ".gitignore"), (0, render_1.renderGitignore)(options)),
        (0, workspaceFs_1.writeText)(vscode.Uri.joinPath(rootUri, "pyproject.toml"), (0, render_1.renderPyproject)(options)),
        ...(options.localEnvironment === false
            ? []
            : [
                (0, workspaceFs_1.writeText)(vscode.Uri.joinPath(rootUri, ".python-version"), (0, render_1.renderPythonVersion)(resolvedPythonVersion)),
            ]),
        (0, workspaceFs_1.writeText)(vscode.Uri.joinPath(rootUri, ".python-project-creator.json"), (0, render_1.renderManifest)(options, resolvedPythonVersion)),
        (0, workspaceFs_1.writeText)(vscode.Uri.joinPath(packageUri, "__init__.py"), (0, render_1.renderPackageInit)(options)),
        (0, workspaceFs_1.writeText)(vscode.Uri.joinPath(vscodeUri, "settings.json"), (0, render_1.renderVscodeSettings)(target, options, quarto)),
        (0, workspaceFs_1.writeText)(vscode.Uri.joinPath(vscodeUri, "extensions.json"), (0, render_1.renderVscodeExtensions)(options)),
    ];
    if ((0, moduleGraph_1.hasModule)(options.modules, "pytest")) {
        const testsUri = vscode.Uri.joinPath(rootUri, "tests");
        await vscode.workspace.fs.createDirectory(testsUri);
        writes.push((0, workspaceFs_1.writeText)(vscode.Uri.joinPath(testsUri, "test_smoke.py"), (0, render_1.renderPytestSmokeTest)(options)));
    }
    if ((0, moduleGraph_1.hasModule)(options.modules, "pre-commit")) {
        writes.push((0, workspaceFs_1.writeText)(vscode.Uri.joinPath(rootUri, ".pre-commit-config.yaml"), (0, render_1.renderPreCommitConfig)(options.projectManager ?? "poetry", target)));
    }
    if ((0, moduleGraph_1.hasModule)(options.modules, "quarto")) {
        const reportsUri = vscode.Uri.joinPath(rootUri, "reports");
        await vscode.workspace.fs.createDirectory(reportsUri);
        writes.push((0, workspaceFs_1.writeText)(vscode.Uri.joinPath(rootUri, "_quarto.yml"), (0, render_1.renderQuartoConfig)()), (0, workspaceFs_1.writeText)(vscode.Uri.joinPath(reportsUri, "index.qmd"), (0, render_1.renderQuartoReport)(options)));
    }
    await Promise.all(writes);
    await (0, editorTasks_1.planEditorFiles)({ ...target, projectUri: rootUri }, options, filePlan_1.workspaceAccess);
    await (0, moduleAssets_1.writeModuleAssets)(rootUri, options, filePlan_1.workspaceAccess);
    await (0, templateExample_1.writeTemplateExample)(rootUri, options, filePlan_1.workspaceAccess);
    await (0, projectDocumentation_1.createProjectDocumentation)(rootUri, options, options.actions.initializeGit || (0, moduleGraph_1.hasModule)(options.modules, "pre-commit"));
}
function validateRelativeFolder(folder) {
    const normalized = folder.replaceAll("\\", "/");
    if (normalized.startsWith("/") ||
        normalized.includes("../") ||
        normalized === ".." ||
        normalized.trim() === "") {
        throw new Error(`Unsafe folder path in template or module: ${folder}`);
    }
}
//# sourceMappingURL=projectFiles.js.map