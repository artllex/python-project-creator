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
exports.loadModules = loadModules;
const vscode = __importStar(require("vscode"));
const MODULE_SOURCE_FILES = [
    "ruff.json",
    "pytest.json",
    "mypy.json",
    "pre-commit.json",
    "jupyter.json",
    "quarto.json",
    "sqlalchemy.json",
    "github-actions.json",
    "pyspark-local.json",
    "spark-connect.json",
    "rest-api.json",
    "http-client.json",
    "smtp-email.json",
];
const KNOWN_MODULE_IDS = new Set([
    "ruff",
    "pytest",
    "mypy",
    "pre-commit",
    "jupyter",
    "quarto",
    "sqlalchemy",
    "github-actions",
    "pyspark-local",
    "spark-connect",
    "rest-api",
    "http-client",
    "smtp-email",
]);
async function loadModules(extensionUri) {
    const modules = [];
    for (const fileName of MODULE_SOURCE_FILES) {
        const uri = vscode.Uri.joinPath(extensionUri, "resources", "modules", fileName);
        const content = await vscode.workspace.fs.readFile(uri);
        const parsed = JSON.parse(new TextDecoder().decode(content));
        modules.push(validateModuleSource(parsed, fileName));
    }
    return modules;
}
function validateModuleSource(value, sourceName) {
    if (!isRecord(value)) {
        throw new Error(`Module ${sourceName} is not a JSON object.`);
    }
    const id = requireString(value, "id", sourceName);
    if (!KNOWN_MODULE_IDS.has(id)) {
        throw new Error(`Unknown module id '${id}' in ${sourceName}.`);
    }
    const category = requireString(value, "category", sourceName);
    if (category !== "development" && category !== "capability") {
        throw new Error(`Invalid module category in ${sourceName}.`);
    }
    return {
        id: id,
        label: requireString(value, "label", sourceName),
        description: requireString(value, "description", sourceName),
        category,
        runtimeDependencies: requireStringArray(value, "runtimeDependencies", sourceName),
        devDependencies: requireStringArray(value, "devDependencies", sourceName),
        folders: requireStringArray(value, "folders", sourceName),
        recommendedExtensions: requireStringArray(value, "recommendedExtensions", sourceName),
        requiresModules: requireStringArray(value, "requiresModules", sourceName).map((dependency) => {
            if (!KNOWN_MODULE_IDS.has(dependency)) {
                throw new Error(`Unknown required module '${dependency}' in ${sourceName}.`);
            }
            return dependency;
        }),
        requiresGit: requireBoolean(value, "requiresGit", sourceName),
    };
}
function requireString(value, key, sourceName) {
    const candidate = value[key];
    if (typeof candidate !== "string" || !candidate.trim()) {
        throw new Error(`Module ${sourceName} has invalid '${key}'.`);
    }
    return candidate;
}
function requireBoolean(value, key, sourceName) {
    const candidate = value[key];
    if (typeof candidate !== "boolean") {
        throw new Error(`Module ${sourceName} has invalid '${key}'.`);
    }
    return candidate;
}
function requireStringArray(value, key, sourceName) {
    const candidate = value[key];
    if (!Array.isArray(candidate) ||
        candidate.some((item) => typeof item !== "string")) {
        throw new Error(`Module ${sourceName} has invalid '${key}'.`);
    }
    return [...candidate];
}
function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
//# sourceMappingURL=moduleRepository.js.map