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
exports.updateGeneratedProject = updateGeneratedProject;
const vscode = __importStar(require("vscode"));
const collections_1 = require("./collections");
const moduleGraph_1 = require("./moduleGraph");
const projectDocumentation_1 = require("./projectDocumentation");
const render_1 = require("./render");
const tomlDocument_1 = require("./tomlDocument");
const workspaceFs_1 = require("./workspaceFs");
async function updateGeneratedProject(target, previousManifest, options, addedModuleIds, quarto, gitRepositoryExists) {
    await updatePyproject(target.projectUri, options, addedModuleIds);
    await createModuleFiles(target.projectUri, options, addedModuleIds);
    await updateGitignore(target.projectUri, options);
    await updateVscodeFiles(target, options, quarto);
    await updateManifest(target.projectUri, previousManifest, options);
    await (0, projectDocumentation_1.updateProjectDocumentation)(target.projectUri, options, gitRepositoryExists ||
        options.actions.initializeGit ||
        (0, moduleGraph_1.hasModule)(options.modules, "pre-commit"));
}
async function updatePyproject(rootUri, options, addedModuleIds) {
    const uri = vscode.Uri.joinPath(rootUri, "pyproject.toml");
    let content = await (0, workspaceFs_1.readText)(uri);
    content = (0, tomlDocument_1.mergeTomlStringArrayInSection)(content, "project", "dependencies", (0, render_1.effectiveRuntimeDependencies)(options));
    content = (0, tomlDocument_1.mergeTomlStringArrayInSection)(content, "dependency-groups", "dev", (0, render_1.effectiveDevDependencies)(options));
    for (const moduleId of addedModuleIds) {
        const sections = (0, render_1.moduleConfigSectionNames)(moduleId);
        if (sections.length === 0) {
            continue;
        }
        const missingAll = sections.every((section) => !content.includes(`[${section}]`));
        if (missingAll) {
            content = (0, tomlDocument_1.insertBeforeBuildSystem)(content, (0, render_1.renderModuleToolConfig)(options, moduleId));
        }
    }
    await (0, workspaceFs_1.writeText)(uri, content);
}
async function createModuleFiles(rootUri, options, addedModuleIds) {
    const added = new Set(addedModuleIds);
    for (const module of options.modules) {
        if (!added.has(module.id)) {
            continue;
        }
        for (const folder of module.folders) {
            const folderUri = vscode.Uri.joinPath(rootUri, ...folder.split("/"));
            await vscode.workspace.fs.createDirectory(folderUri);
        }
    }
    if (added.has("pytest")) {
        const testsUri = vscode.Uri.joinPath(rootUri, "tests");
        await vscode.workspace.fs.createDirectory(testsUri);
        const testUri = vscode.Uri.joinPath(testsUri, "test_smoke.py");
        if (!(await (0, workspaceFs_1.uriExists)(testUri))) {
            await (0, workspaceFs_1.writeText)(testUri, (0, render_1.renderPytestSmokeTest)(options));
        }
    }
    if (added.has("pre-commit")) {
        const uri = vscode.Uri.joinPath(rootUri, ".pre-commit-config.yaml");
        if (!(await (0, workspaceFs_1.uriExists)(uri))) {
            await (0, workspaceFs_1.writeText)(uri, (0, render_1.renderPreCommitConfig)());
        }
    }
    if (added.has("quarto")) {
        const reportsUri = vscode.Uri.joinPath(rootUri, "reports");
        await vscode.workspace.fs.createDirectory(reportsUri);
        const configUri = vscode.Uri.joinPath(rootUri, "_quarto.yml");
        const reportUri = vscode.Uri.joinPath(reportsUri, "index.qmd");
        if (!(await (0, workspaceFs_1.uriExists)(configUri))) {
            await (0, workspaceFs_1.writeText)(configUri, (0, render_1.renderQuartoConfig)());
        }
        if (!(await (0, workspaceFs_1.uriExists)(reportUri))) {
            await (0, workspaceFs_1.writeText)(reportUri, (0, render_1.renderQuartoReport)(options));
        }
    }
}
async function updateGitignore(rootUri, options) {
    const uri = vscode.Uri.joinPath(rootUri, ".gitignore");
    let content = (await (0, workspaceFs_1.uriExists)(uri)) ? await (0, workspaceFs_1.readText)(uri) : "";
    const entries = [
        [(0, moduleGraph_1.hasModule)(options.modules, "ruff"), [".ruff_cache/"]],
        [(0, moduleGraph_1.hasModule)(options.modules, "pytest"), [".pytest_cache/", ".coverage", "coverage.xml", "htmlcov/"]],
        [(0, moduleGraph_1.hasModule)(options.modules, "mypy"), [".mypy_cache/"]],
        [(0, moduleGraph_1.hasModule)(options.modules, "jupyter"), [".ipynb_checkpoints/"]],
        [(0, moduleGraph_1.hasModule)(options.modules, "quarto"), [".quarto/", "_output/"]],
    ];
    const missing = entries
        .filter(([enabled]) => enabled)
        .flatMap(([, values]) => values)
        .filter((entry) => !content.split(/\r?\n/).includes(entry));
    if (missing.length > 0) {
        content = `${content.trimEnd()}\n\n# Added by Python Project Creator\n${missing.join("\n")}\n`;
        await (0, workspaceFs_1.writeText)(uri, content);
    }
}
async function updateVscodeFiles(target, options, quarto, gitRepositoryExists) {
    const vscodeUri = vscode.Uri.joinPath(target.projectUri, ".vscode");
    await vscode.workspace.fs.createDirectory(vscodeUri);
    const settingsUri = vscode.Uri.joinPath(vscodeUri, "settings.json");
    const desiredSettings = JSON.parse((0, render_1.renderVscodeSettings)(target, options, quarto));
    const currentSettings = await (0, workspaceFs_1.readJsonObject)(settingsUri);
    await (0, workspaceFs_1.writeText)(settingsUri, `${JSON.stringify((0, workspaceFs_1.deepMerge)(currentSettings, desiredSettings), null, 2)}\n`);
    const extensionsUri = vscode.Uri.joinPath(vscodeUri, "extensions.json");
    const desiredExtensions = JSON.parse((0, render_1.renderVscodeExtensions)(options));
    const currentExtensions = await (0, workspaceFs_1.readJsonObject)(extensionsUri);
    const recommendations = (0, collections_1.unique)([
        ...(currentExtensions.recommendations ?? []),
        ...(desiredExtensions.recommendations ?? []),
    ]);
    await (0, workspaceFs_1.writeText)(extensionsUri, `${JSON.stringify({ ...currentExtensions, recommendations }, null, 2)}\n`);
}
async function updateManifest(rootUri, previousManifest, options) {
    const updated = {
        ...previousManifest,
        profile: options.profile,
        modules: (0, moduleGraph_1.moduleIds)(options.modules),
    };
    await (0, workspaceFs_1.writeText)(vscode.Uri.joinPath(rootUri, ".python-project-creator.json"), `${JSON.stringify(updated, null, 2)}\n`);
}
//# sourceMappingURL=projectUpdater.js.map