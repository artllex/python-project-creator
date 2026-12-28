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
exports.readOrAdoptManifest = readOrAdoptManifest;
exports.parseManifest = parseManifest;
exports.assertCompatiblePyproject = assertCompatiblePyproject;
const presetVariants_1 = require("./presetVariants");
const additionalRequirements_1 = require("./additionalRequirements");
const aiOptions_1 = require("./aiOptions");
const templateCatalog_1 = require("./templateCatalog");
const moduleCatalog_1 = require("./moduleCatalog");
const managerPolicy_1 = require("./managerPolicy");
const node_path_1 = require("node:path");
const platform_1 = require("./platform");
const tooling_1 = require("./tooling");
const vscode = __importStar(require("vscode"));
const moduleDetection_1 = require("./moduleDetection");
const editorOptions_1 = require("./editorOptions");
const naming_1 = require("./naming");
const pythonRequest_1 = require("./pythonRequest");
const tomlDocument_1 = require("./tomlDocument");
const workspaceFs_1 = require("./workspaceFs");
async function readOrAdoptManifest(rootUri, allModules) {
    const manifestUri = vscode.Uri.joinPath(rootUri, ".python-project-creator.json");
    if (await (0, workspaceFs_1.uriExists)(manifestUri)) {
        const manifest = parseManifest(await (0, workspaceFs_1.readText)(manifestUri), allModules);
        const pinUri = vscode.Uri.joinPath(rootUri, ".python-version");
        if ((await (0, workspaceFs_1.uriExists)(pinUri)) &&
            (await (0, workspaceFs_1.readText)(pinUri)).trim() !== manifest.pythonResolved) {
            throw new Error("The manifest Python version conflicts with .python-version. Reconcile the versions before adding modules.");
        }
        return manifest;
    }
    const pyprojectUri = vscode.Uri.joinPath(rootUri, "pyproject.toml");
    if (!(await (0, workspaceFs_1.uriExists)(pyprojectUri))) {
        throw new Error("The current workspace has neither .python-project-creator.json " +
            "nor pyproject.toml.");
    }
    const adoptionChoice = await vscode.window.showWarningMessage("This project has no Python Project Creator manifest. The extension " +
        "can inspect its PEP 621 pyproject.toml, detect existing modules and " +
        "adopt the project before adding new modules.", { modal: true }, "Adopt project");
    if (adoptionChoice !== "Adopt project") {
        return undefined;
    }
    const pyproject = await (0, workspaceFs_1.readText)(pyprojectUri);
    assertCompatiblePyproject(pyproject);
    const projectName = (0, tomlDocument_1.readTomlStringFromSection)(pyproject, "project", "name") ??
        lastUriSegment(rootUri) ??
        "python-project";
    const packageName = (0, tomlDocument_1.inferPoetryPackageInclude)(pyproject) ?? safePackageName(projectName);
    if (!isProjectName(projectName) || !isPackageName(packageName)) {
        throw new Error("Project adoption requires a valid distribution name and a simple Python package identifier.");
    }
    const pythonVersion = await confirmPythonVersion(rootUri, pyproject);
    if (!pythonVersion) {
        return undefined;
    }
    const detectedManagers = [];
    for (const manager of managerPolicy_1.managers) {
        const file = managerPolicy_1.managerDefinitions[manager].lockFile;
        if (await (0, workspaceFs_1.uriExists)(vscode.Uri.joinPath(rootUri, file)))
            detectedManagers.push(manager);
    }
    if (!detectedManagers.length) {
        if ((await (0, workspaceFs_1.uriExists)(vscode.Uri.joinPath(rootUri, "pdm.toml"))) ||
            (0, tomlDocument_1.hasTomlSection)(pyproject, "tool.pdm"))
            detectedManagers.push("pdm");
        if ((0, tomlDocument_1.hasTomlSection)(pyproject, "tool.hatch.envs.default"))
            detectedManagers.push("hatch");
        if ((0, tomlDocument_1.hasTomlSection)(pyproject, "tool.uv"))
            detectedManagers.push("uv");
    }
    if (detectedManagers.length > 1)
        throw new Error("Conflicting manager files exist. Reconcile the project manager before adoption.");
    const selectedManager = detectedManagers[0] ?? "poetry";
    const target = (0, platform_1.createProjectTarget)(rootUri);
    const interpreter = (0, tooling_1.environmentPython)(target, selectedManager);
    const hasEnvironment = await (0, workspaceFs_1.uriExists)(vscode.Uri.joinPath(rootUri, (0, tooling_1.environmentFolder)(selectedManager)));
    return {
        projectManager: selectedManager,
        pythonProvider: selectedManager === "conda"
            ? "conda"
            : hasEnvironment
                ? "existing"
                : "uv",
        ...(hasEnvironment ? { pythonExecutable: interpreter } : {}),
        schemaVersion: 1,
        projectName,
        packageName,
        templateId: "minimal",
        templateLabel: "Adopted existing project",
        profile: "custom",
        modules: await (0, moduleDetection_1.detectExistingModules)(rootUri, pyproject, allModules),
        pythonRequested: pythonVersion,
        pythonResolved: pythonVersion,
    };
}
function parseManifest(content, allModules) {
    const value = JSON.parse(content);
    if (!isProjectManifest(value, allModules)) {
        throw new Error("The Python Project Creator manifest is invalid.");
    }
    return {
        ...value,
        projectManager: value.projectManager ?? "poetry",
        pythonProvider: value.pythonProvider ?? "uv",
    };
}
function assertCompatiblePyproject(content) {
    if (!(0, tomlDocument_1.hasTomlSection)(content, "project")) {
        throw new Error("Project adoption currently requires a PEP 621 [project] section.");
    }
    if (!(0, tomlDocument_1.hasTomlArrayInSection)(content, "project", "dependencies")) {
        throw new Error("Project adoption requires a dependencies array in [project].");
    }
    if (!(0, tomlDocument_1.hasTomlArrayInSection)(content, "dependency-groups", "dev")) {
        throw new Error("Project adoption currently requires [dependency-groups] with a dev array.");
    }
    (0, tomlDocument_1.readTomlStringArray)(content, "project", "dependencies");
    (0, tomlDocument_1.readTomlStringArray)(content, "dependency-groups", "dev");
}
async function confirmPythonVersion(rootUri, pyproject) {
    const versionUri = vscode.Uri.joinPath(rootUri, ".python-version");
    let candidate;
    if (await (0, workspaceFs_1.uriExists)(versionUri)) {
        const firstLine = (await (0, workspaceFs_1.readText)(versionUri)).split(/\r?\n/)[0]?.trim();
        if (firstLine && (0, naming_1.validatePythonVersion)(firstLine) === undefined) {
            candidate = firstLine;
        }
    }
    if (!candidate) {
        const requirement = (0, tomlDocument_1.readTomlStringFromSection)(pyproject, "project", "requires-python");
        candidate = requirement?.match(/\b3\.\d+(?:\.\d+)?\b/)?.[0];
    }
    const selected = await vscode.window.showInputBox({
        title: "Python Project Creator: Adopt project",
        prompt: "Confirm the Python version used to manage this existing project",
        value: candidate ?? "3.11",
        placeHolder: "3.11",
        ignoreFocusOut: true,
        validateInput: naming_1.validatePythonVersion,
    });
    return selected?.trim();
}
const KNOWN_MODULES = moduleCatalog_1.moduleIds;
const TEMPLATE_IDS = templateCatalog_1.templateIds;
function isProjectName(value) {
    return (typeof value === "string" &&
        /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/.test(value));
}
function isPackageName(value) {
    return typeof value === "string" && /^[A-Za-z_][A-Za-z0-9_]*$/.test(value);
}
function validVersion(value) {
    return (typeof value === "string" &&
        value === value.trim() &&
        !(0, naming_1.validatePythonVersion)(value) &&
        value.split(".").every((part) => Number.isSafeInteger(Number(part))));
}
function isProjectManifest(value, allModules) {
    if (!(0, workspaceFs_1.isRecord)(value) ||
        value.schemaVersion !== 1 ||
        (value.presetVariantId !== undefined &&
            !(0, presetVariants_1.validPresetVariant)(String(value.templateId), value.presetVariantId)) ||
        (value.additionalRequirements !== undefined &&
            !(0, additionalRequirements_1.validAdditionalRequirements)(value.additionalRequirements)) ||
        (value.ai !== undefined && !(0, aiOptions_1.validAiOptions)(value.ai)) ||
        (value.templateLibraries !== undefined &&
            (!Array.isArray(value.templateLibraries) ||
                !value.templateLibraries.every((id) => typeof id === "string") ||
                new Set(value.templateLibraries).size !==
                    value.templateLibraries.length)) ||
        (value.templateExample !== undefined &&
            typeof value.templateExample !== "boolean") ||
        (value.editor !== undefined && !(0, editorOptions_1.isEditorOptions)(value.editor)) ||
        (value.pythonProvider !== undefined &&
            ![...managerPolicy_1.managers, "existing"].includes(String(value.pythonProvider))) ||
        (value.pythonExecutable !== undefined &&
            (typeof value.pythonExecutable !== "string" ||
                !(node_path_1.win32.isAbsolute(value.pythonExecutable) ||
                    node_path_1.posix.isAbsolute(value.pythonExecutable)))) ||
        (value.pythonProvider === "existing" && !value.pythonExecutable) ||
        !(0, managerPolicy_1.compatibleManagers)((value.pythonProvider ?? "uv"), String(value.projectManager ?? "poetry")) ||
        (value.projectManager !== undefined &&
            !managerPolicy_1.managers.includes(value.projectManager)) ||
        !isProjectName(value.projectName) ||
        !isPackageName(value.packageName) ||
        typeof value.templateId !== "string" ||
        !TEMPLATE_IDS.includes(value.templateId) ||
        typeof value.templateLabel !== "string" ||
        !value.templateLabel.trim() ||
        typeof value.profile !== "string" ||
        !["quick", "standard", "strict", "custom"].includes(value.profile) ||
        !Array.isArray(value.modules) ||
        !validVersion(value.pythonRequested) ||
        (value.localEnvironment !== undefined &&
            typeof value.localEnvironment !== "boolean") ||
        (value.localEnvironment === false
            ? value.pythonResolved !== "" ||
                !value.modules.includes("databricks") ||
                value.pythonExecutable !== undefined ||
                value.pythonProvider !== undefined ||
                value.projectManager !== undefined
            : !validVersion(value.pythonResolved) ||
                value.pythonResolved.split(".").length !== 3 ||
                !(0, pythonRequest_1.versionMatchesRequest)(value.pythonResolved, value.pythonRequested)))
        return false;
    const known = new Set(allModules?.map((module) => module.id) ?? KNOWN_MODULES);
    if (!value.modules.every((module) => typeof module === "string" && known.has(module)) ||
        new Set(value.modules).size !== value.modules.length)
        return false;
    const selected = new Set(value.modules);
    const requiredByProfile = {
        quick: ["ruff"],
        standard: ["ruff", "pytest", "pre-commit"],
        strict: ["ruff", "pytest", "mypy", "pre-commit"],
        custom: [],
    };
    if (!requiredByProfile[value.profile].every((module) => selected.has(module)))
        return false;
    const dependencies = allModules?.map((module) => [module.id, module.requiresModules]) ?? [
        ["quarto", ["jupyter"]],
        ["pre-commit", ["ruff"]],
    ];
    if (selected.has("pyspark-local") && selected.has("spark-connect"))
        return false;
    if (selected.has("rest-api") && !selected.has("pytest"))
        return false;
    return dependencies.every(([id, required]) => !selected.has(id) ||
        required.every((dependency) => selected.has(dependency)));
}
function safePackageName(projectName) {
    const value = projectName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, "_")
        .replace(/^_+|_+$/g, "");
    return /^[0-9]/.test(value) ? `project_${value}` : value || "project";
}
function lastUriSegment(uri) {
    return uri.path.split("/").filter(Boolean).at(-1);
}
//# sourceMappingURL=projectAdoption.js.map