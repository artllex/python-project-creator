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
const vscode = __importStar(require("vscode"));
const moduleDetection_1 = require("./moduleDetection");
const naming_1 = require("./naming");
const tomlDocument_1 = require("./tomlDocument");
const workspaceFs_1 = require("./workspaceFs");
async function readOrAdoptManifest(rootUri, allModules) {
    const manifestUri = vscode.Uri.joinPath(rootUri, ".python-project-creator.json");
    if (await (0, workspaceFs_1.uriExists)(manifestUri)) {
        return parseManifest(await (0, workspaceFs_1.readText)(manifestUri));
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
    const pythonVersion = await confirmPythonVersion(rootUri, pyproject);
    if (!pythonVersion) {
        return undefined;
    }
    return {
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
function parseManifest(content) {
    const value = JSON.parse(content);
    if (!isProjectManifest(value)) {
        throw new Error("The Python Project Creator manifest is invalid.");
    }
    return value;
}
function assertCompatiblePyproject(content) {
    if (!content.includes("[project]")) {
        throw new Error("Project adoption currently requires a PEP 621 [project] section.");
    }
    if (!(0, tomlDocument_1.hasTomlArrayInSection)(content, "project", "dependencies")) {
        throw new Error("Project adoption requires a dependencies array in [project].");
    }
    if (!(0, tomlDocument_1.hasTomlArrayInSection)(content, "dependency-groups", "dev")) {
        throw new Error("Project adoption currently requires [dependency-groups] with a dev array.");
    }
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
function isProjectManifest(value) {
    if (!(0, workspaceFs_1.isRecord)(value)) {
        return false;
    }
    return (value.schemaVersion === 1 &&
        typeof value.projectName === "string" &&
        typeof value.packageName === "string" &&
        typeof value.templateId === "string" &&
        typeof value.templateLabel === "string" &&
        typeof value.profile === "string" &&
        Array.isArray(value.modules) &&
        value.modules.every((item) => typeof item === "string") &&
        typeof value.pythonRequested === "string" &&
        typeof value.pythonResolved === "string");
}
function safePackageName(projectName) {
    const value = projectName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, "_")
        .replace(/^_+|_+$/g, "");
    return value || "project";
}
function lastUriSegment(uri) {
    return uri.path.split("/").filter(Boolean).at(-1);
}
//# sourceMappingURL=projectAdoption.js.map