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
const pythonRequest_1 = require("./pythonRequest");
const moduleGraph_1 = require("./moduleGraph");
const projectDocumentation_1 = require("./projectDocumentation");
const render_1 = require("./render");
const tomlDocument_1 = require("./tomlDocument");
const workspaceFs_1 = require("./workspaceFs");
const jsoncDocument_1 = require("./jsoncDocument");
async function updateGeneratedProject(target, previousManifest, options, addedModuleIds, quarto, gitRepositoryExists) {
    const pinUri = vscode.Uri.joinPath(target.projectUri, ".python-version");
    const previousPin = await (0, workspaceFs_1.uriExists)(pinUri) ? (await (0, workspaceFs_1.readText)(pinUri)).trim() : undefined;
    if (previousPin && !(0, pythonRequest_1.versionMatchesRequest)(previousManifest.pythonResolved, previousPin))
        throw new Error("Python pin conflicts with the resolved interpreter. No configuration was updated.");
    const vscodeFiles = await planVscodeFiles(target, options, quarto);
    const pyproject = await planPyproject(target.projectUri, options, addedModuleIds);
    await (0, workspaceFs_1.writeText)(pyproject.uri, pyproject.content);
    await createModuleFiles(target, options, addedModuleIds);
    await updateGitignore(target.projectUri, options);
    await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(target.projectUri, ".vscode"));
    for (const file of vscodeFiles) {
        if (file.changed)
            await (0, workspaceFs_1.writeText)(file.uri, file.content);
    }
    await updateManifest(target.projectUri, previousManifest, options);
    if (previousPin !== previousManifest.pythonResolved)
        await (0, workspaceFs_1.writeText)(pinUri, previousManifest.pythonResolved + "\n");
    await (0, projectDocumentation_1.updateProjectDocumentation)(target.projectUri, options, gitRepositoryExists ||
        options.actions.initializeGit ||
        (0, moduleGraph_1.hasModule)(options.modules, "pre-commit"));
}
async function planPyproject(rootUri, options, addedModuleIds) {
    const uri = vscode.Uri.joinPath(rootUri, "pyproject.toml");
    let content = await (0, workspaceFs_1.readText)(uri);
    const added = options.modules.filter(module => addedModuleIds.includes(module.id));
    const runtime = added.flatMap(module => module.runtimeDependencies);
    const dev = added.flatMap(module => module.devDependencies);
    if (addedModuleIds.includes("mypy") &&
        [...(0, tomlDocument_1.readTomlStringArray)(content, "project", "dependencies"), ...runtime].some(requirement => (0, tomlDocument_1.dependencyName)(requirement) === "pandas")) {
        dev.push("pandas-stubs", "types-python-dateutil");
    }
    content = (0, tomlDocument_1.mergeTomlStringArrayInSection)(content, "project", "dependencies", runtime);
    content = (0, tomlDocument_1.mergeTomlStringArrayInSection)(content, "dependency-groups", "dev", dev);
    for (const moduleId of addedModuleIds) {
        const sections = (0, render_1.moduleConfigSectionNames)(moduleId);
        if (sections.length === 0) {
            continue;
        }
        const missingAll = sections.every((section) => !(0, tomlDocument_1.hasTomlSection)(content, section));
        if (missingAll) {
            content = (0, tomlDocument_1.insertBeforeBuildSystem)(content, (0, render_1.renderModuleToolConfig)(options, moduleId));
        }
    }
    return { uri, content };
}
async function createModuleFiles(target, options, addedModuleIds) {
    const rootUri = target.projectUri;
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
            await (0, workspaceFs_1.writeText)(uri, (0, render_1.renderPreCommitConfig)(options.projectManager ?? "poetry", target));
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
async function planVscodeFiles(target, options, quarto) {
    const vscodeUri = vscode.Uri.joinPath(target.projectUri, ".vscode");
    const settingsUri = vscode.Uri.joinPath(vscodeUri, "settings.json");
    const extensionsUri = vscode.Uri.joinPath(vscodeUri, "extensions.json");
    const settingsExists = await (0, workspaceFs_1.uriExists)(settingsUri);
    const extensionsExists = await (0, workspaceFs_1.uriExists)(extensionsUri);
    const currentSettings = settingsExists ? await (0, workspaceFs_1.readText)(settingsUri) : "{}\n";
    const currentExtensions = extensionsExists ? await (0, workspaceFs_1.readText)(extensionsUri) : "{}\n";
    const desiredSettings = JSON.parse((0, render_1.renderVscodeSettings)(target, options, quarto));
    const desiredExtensions = JSON.parse((0, render_1.renderVscodeExtensions)(options));
    const settings = (0, jsoncDocument_1.mergeJsoncDefaults)(currentSettings, desiredSettings);
    const extensions = (0, jsoncDocument_1.mergeJsoncRecommendations)(currentExtensions, desiredExtensions.recommendations);
    return [
        { uri: settingsUri, content: settings, changed: !settingsExists || settings !== currentSettings },
        { uri: extensionsUri, content: extensions, changed: !extensionsExists || extensions !== currentExtensions },
    ];
}
async function updateManifest(rootUri, previousManifest, options) {
    const updated = {
        ...previousManifest,
        projectManager: options.projectManager ?? previousManifest.projectManager ?? "poetry",
        pythonProvider: options.pythonProvider ?? previousManifest.pythonProvider ?? "uv",
        pythonExecutable: options.pythonExecutable ?? previousManifest.pythonExecutable,
        profile: options.profile,
        modules: (0, moduleGraph_1.moduleIds)(options.modules),
    };
    await (0, workspaceFs_1.writeText)(vscode.Uri.joinPath(rootUri, ".python-project-creator.json"), `${JSON.stringify(updated, null, 2)}\n`);
}
//# sourceMappingURL=projectUpdater.js.map