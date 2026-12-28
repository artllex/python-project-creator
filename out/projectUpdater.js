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
const projectDependencies_1 = require("./projectDependencies");
const integrationRequirements_1 = require("./integrationRequirements");
const templateExample_1 = require("./templateExample");
const editorTasks_1 = require("./editorTasks");
const moduleAssets_1 = require("./moduleAssets");
const condaEnvironment_1 = require("./condaEnvironment");
const vscode = __importStar(require("vscode"));
const pythonRequest_1 = require("./pythonRequest");
const moduleGraph_1 = require("./moduleGraph");
const projectDocumentation_1 = require("./projectDocumentation");
const render_1 = require("./render");
const tomlDocument_1 = require("./tomlDocument");
const filePlan_1 = require("./filePlan");
const yaml_1 = require("yaml");
const jsoncDocument_1 = require("./jsoncDocument");
async function updateGeneratedProject(target, previousManifest, options, addedModuleIds, quarto, gitRepositoryExists) {
    const io = new filePlan_1.ProjectFilePlan();
    const pinUri = vscode.Uri.joinPath(target.projectUri, ".python-version");
    const previousPin = (await io.uriExists(pinUri))
        ? (await io.readText(pinUri)).trim()
        : undefined;
    if (previousPin &&
        !(0, pythonRequest_1.versionMatchesRequest)(previousManifest.pythonResolved, previousPin))
        throw new Error("Python pin conflicts with the resolved interpreter. No configuration was updated.");
    const vscodeFiles = await planVscodeFiles(target, options, quarto, io);
    await (0, editorTasks_1.planEditorFiles)(target, options, io);
    const pyproject = await planPyproject(target.projectUri, options, addedModuleIds, io, options.templateUpdate === true ||
        previousManifest.templateId !== options.template.id);
    if (options.projectManager === "conda") {
        (0, condaEnvironment_1.condaRequirements)(pyproject.content);
        const uri = vscode.Uri.joinPath(target.projectUri, "environment.yml");
        if (await io.uriExists(uri))
            (0, condaEnvironment_1.validateCondaSpecification)(await io.readText(uri), previousManifest.pythonResolved);
    }
    await io.writeText(pyproject.uri, pyproject.content);
    await createModuleFiles(target, options, addedModuleIds, io);
    await updateGitignore(target.projectUri, options, io);
    await io.createDirectory(vscode.Uri.joinPath(target.projectUri, ".vscode"));
    for (const file of vscodeFiles) {
        if (file.changed)
            await io.writeText(file.uri, file.content);
    }
    if (options.localEnvironment !== false &&
        previousPin !== previousManifest.pythonResolved)
        await io.writeText(pinUri, previousManifest.pythonResolved + "\n");
    await (0, moduleAssets_1.writeModuleAssets)(target.projectUri, options, io);
    await (0, templateExample_1.writeTemplateExample)(target.projectUri, options, io);
    for (const folder of options.template.folders) {
        const uri = vscode.Uri.joinPath(target.projectUri, ...folder.split("/"));
        await io.createDirectory(uri);
        const keep = vscode.Uri.joinPath(uri, ".gitkeep");
        if (!(await io.uriExists(keep)))
            await io.writeText(keep, "");
    }
    const readmeUri = vscode.Uri.joinPath(target.projectUri, "README.md");
    if (await io.uriExists(readmeUri)) {
        const readme = await io.readText(readmeUri);
        const line = `- Template: ${previousManifest.templateLabel}`;
        await io.writeText(readmeUri, readme
            .split("\n")
            .map((text) => text.trimEnd() === line
            ? `- Template: ${options.template.label}${text.endsWith("\r") ? "\r" : ""}`
            : text)
            .join("\n"));
    }
    await updateManifest(target.projectUri, previousManifest, options, io);
    await (0, projectDocumentation_1.updateProjectDocumentation)(target.projectUri, options, gitRepositoryExists ||
        options.actions.initializeGit ||
        (0, moduleGraph_1.hasModule)(options.modules, "pre-commit"), io);
    await io.apply();
}
async function planPyproject(rootUri, options, addedModuleIds, io, includeTemplate = false) {
    const uri = vscode.Uri.joinPath(rootUri, "pyproject.toml");
    let content = await io.readText(uri);
    const added = options.modules.filter((module) => addedModuleIds.includes(module.id));
    const runtime = [
        ...(includeTemplate ? (0, projectDependencies_1.selectedTemplateRequirements)(options.template) : []),
        ...(0, integrationRequirements_1.integrationRequirements)(options.modules.map((module) => module.id)),
        ...added.flatMap((module) => module.runtimeDependencies),
    ];
    const dev = [
        ...(includeTemplate ? options.template.devDependencies : []),
        ...added.flatMap((module) => module.devDependencies),
    ];
    const sparkPackages = new Set([
        ...(0, tomlDocument_1.readTomlStringArray)(content, "project", "dependencies"),
        ...(0, tomlDocument_1.readTomlStringArray)(content, "dependency-groups", "dev"),
        ...runtime,
        ...dev,
    ].map(tomlDocument_1.dependencyName));
    if (sparkPackages.has("pyspark") && sparkPackages.has("pyspark-client"))
        throw new Error("PySpark Local and Spark Connect Client cannot share an environment. No project files were updated.");
    if (addedModuleIds.includes("mypy") &&
        [
            ...(0, tomlDocument_1.readTomlStringArray)(content, "project", "dependencies"),
            ...runtime,
        ].some((requirement) => (0, tomlDocument_1.dependencyName)(requirement) === "pandas")) {
        dev.push("pandas-stubs", "types-python-dateutil");
    }
    content = (0, tomlDocument_1.mergeTomlStringArrayInSection)(content, "project", "dependencies", runtime);
    content = (0, tomlDocument_1.mergeTomlStringArrayInSection)(content, "dependency-groups", "dev", dev);
    content = (0, tomlDocument_1.ensureHatchDirectReferences)(content);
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
async function createModuleFiles(target, options, addedModuleIds, io) {
    const rootUri = target.projectUri;
    for (const name of [".pre-commit-config.yaml", "_quarto.yml"]) {
        const uri = vscode.Uri.joinPath(rootUri, name);
        if (await io.uriExists(uri)) {
            const document = (0, yaml_1.parseDocument)(await io.readText(uri), {
                uniqueKeys: true,
            });
            if (document.errors.length)
                throw new Error(`Invalid YAML in ${name}; no project files were updated.`);
        }
    }
    const added = new Set(addedModuleIds);
    for (const module of options.modules) {
        if (!added.has(module.id)) {
            continue;
        }
        for (const folder of module.folders) {
            const folderUri = vscode.Uri.joinPath(rootUri, ...folder.split("/"));
            await io.createDirectory(folderUri);
        }
    }
    if (added.has("pytest")) {
        const testsUri = vscode.Uri.joinPath(rootUri, "tests");
        await io.createDirectory(testsUri);
        const testUri = vscode.Uri.joinPath(testsUri, "test_smoke.py");
        if (!(await io.uriExists(testUri))) {
            await io.writeText(testUri, (0, render_1.renderPytestSmokeTest)(options));
        }
    }
    if (added.has("pre-commit")) {
        const uri = vscode.Uri.joinPath(rootUri, ".pre-commit-config.yaml");
        if (!(await io.uriExists(uri))) {
            await io.writeText(uri, (0, render_1.renderPreCommitConfig)(options.projectManager ?? "poetry", target));
        }
    }
    if (added.has("quarto")) {
        const reportsUri = vscode.Uri.joinPath(rootUri, "reports");
        await io.createDirectory(reportsUri);
        const configUri = vscode.Uri.joinPath(rootUri, "_quarto.yml");
        const reportUri = vscode.Uri.joinPath(reportsUri, "index.qmd");
        if (!(await io.uriExists(configUri))) {
            await io.writeText(configUri, (0, render_1.renderQuartoConfig)());
        }
        if (!(await io.uriExists(reportUri))) {
            await io.writeText(reportUri, (0, render_1.renderQuartoReport)(options));
        }
    }
}
async function updateGitignore(rootUri, options, io) {
    const uri = vscode.Uri.joinPath(rootUri, ".gitignore");
    let content = (await io.uriExists(uri)) ? await io.readText(uri) : "";
    const entries = [
        [(0, moduleGraph_1.hasModule)(options.modules, "databricks"), [".databricks/"]],
        [
            (0, moduleGraph_1.hasModule)(options.modules, "smtp-email"),
            [".env", ".env.*", "!.env.example"],
        ],
        [(0, moduleGraph_1.hasModule)(options.modules, "ruff"), [".ruff_cache/"]],
        [
            (0, moduleGraph_1.hasModule)(options.modules, "pytest"),
            [".pytest_cache/", ".coverage", "coverage.xml", "htmlcov/"],
        ],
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
        await io.writeText(uri, content);
    }
}
async function planVscodeFiles(target, options, quarto, io) {
    const vscodeUri = vscode.Uri.joinPath(target.projectUri, ".vscode");
    const settingsUri = vscode.Uri.joinPath(vscodeUri, "settings.json");
    const extensionsUri = vscode.Uri.joinPath(vscodeUri, "extensions.json");
    const settingsExists = await io.uriExists(settingsUri);
    const extensionsExists = await io.uriExists(extensionsUri);
    const currentSettings = settingsExists
        ? await io.readText(settingsUri)
        : "{}\n";
    const currentExtensions = extensionsExists
        ? await io.readText(extensionsUri)
        : "{}\n";
    const desiredSettings = (0, jsoncDocument_1.parseJsoncObject)((0, render_1.renderVscodeSettings)(target, options, quarto));
    const desiredExtensions = JSON.parse((0, render_1.renderVscodeExtensions)(options));
    const settings = (0, jsoncDocument_1.mergeJsoncDefaults)(currentSettings, desiredSettings);
    const extensions = (0, jsoncDocument_1.mergeJsoncRecommendations)(currentExtensions, desiredExtensions.recommendations);
    return [
        {
            uri: settingsUri,
            content: settings,
            changed: !settingsExists || settings !== currentSettings,
        },
        {
            uri: extensionsUri,
            content: extensions,
            changed: !extensionsExists || extensions !== currentExtensions,
        },
    ];
}
async function updateManifest(rootUri, previousManifest, options, io) {
    const updated = {
        ...previousManifest,
        additionalRequirements: options.template.additionalRequirements ??
            previousManifest.additionalRequirements,
        ai: options.template.ai ?? previousManifest.ai,
        templateId: options.template.id,
        templateLabel: options.template.label,
        templateLibraries: options.template.selectedLibraryIds,
        presetVariantId: options.template.presetVariantId,
        templateExample: options.actions.generateExample ?? previousManifest.templateExample,
        editor: options.editor ?? previousManifest.editor,
        projectManager: options.localEnvironment === false
            ? undefined
            : (options.projectManager ??
                previousManifest.projectManager ??
                "poetry"),
        pythonProvider: options.localEnvironment === false
            ? undefined
            : (options.pythonProvider ?? previousManifest.pythonProvider ?? "uv"),
        pythonExecutable: options.pythonExecutable ?? previousManifest.pythonExecutable,
        profile: options.profile,
        modules: (0, moduleGraph_1.moduleIds)(options.modules),
    };
    await io.writeText(vscode.Uri.joinPath(rootUri, ".python-project-creator.json"), `${JSON.stringify(updated, null, 2)}\n`);
}
//# sourceMappingURL=projectUpdater.js.map