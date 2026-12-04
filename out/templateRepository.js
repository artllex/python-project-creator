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
exports.loadTemplates = loadTemplates;
const vscode = __importStar(require("vscode"));
const collections_1 = require("./collections");
const TEMPLATE_SOURCE_FILES = [
    "base.json",
    "minimal.json",
    "data-science.json",
    "machine-learning.json",
    "bayesian-marketing.json",
    "package.json",
];
const SELECTABLE_TEMPLATE_IDS = [
    "minimal",
    "data-science",
    "machine-learning",
    "bayesian-marketing",
    "package",
];
const KNOWN_MODULE_IDS = new Set([
    "ruff",
    "pytest",
    "mypy",
    "pre-commit",
    "jupyter",
    "quarto",
    "sqlalchemy",
]);
async function loadTemplates(extensionUri) {
    const sources = new Map();
    for (const fileName of TEMPLATE_SOURCE_FILES) {
        const uri = vscode.Uri.joinPath(extensionUri, "resources", "templates", fileName);
        const content = await vscode.workspace.fs.readFile(uri);
        const parsed = JSON.parse(new TextDecoder().decode(content));
        const source = validateTemplateSource(parsed, fileName);
        if (sources.has(source.id)) {
            throw new Error(`Duplicate template id: ${source.id}`);
        }
        sources.set(source.id, source);
    }
    return SELECTABLE_TEMPLATE_IDS.map((templateId) => resolveTemplate(templateId, sources, new Set()));
}
function resolveTemplate(templateId, sources, resolving) {
    const source = sources.get(templateId);
    if (!source) {
        throw new Error(`Template '${templateId}' was not found.`);
    }
    if (resolving.has(templateId)) {
        throw new Error(`Circular template inheritance detected at '${templateId}'.`);
    }
    if (!source.extends) {
        return {
            ...withoutExtends(source),
            quartoRecommended: source.quartoRecommended ?? false,
            recommendedExtensions: (0, collections_1.unique)(source.recommendedExtensions ?? []),
            defaultModules: uniqueModules(source.defaultModules ?? []),
        };
    }
    const nextResolving = new Set(resolving);
    nextResolving.add(templateId);
    const parent = resolveTemplate(source.extends, sources, nextResolving);
    return {
        id: source.id,
        label: source.label,
        description: source.description,
        recommendedPython: source.recommendedPython,
        compatibilityNote: source.compatibilityNote,
        quartoRecommended: source.quartoRecommended ?? parent.quartoRecommended,
        runtimeDependencies: (0, collections_1.unique)([
            ...parent.runtimeDependencies,
            ...source.runtimeDependencies,
        ]),
        devDependencies: (0, collections_1.unique)([
            ...parent.devDependencies,
            ...source.devDependencies,
        ]),
        folders: (0, collections_1.unique)([...parent.folders, ...source.folders]),
        recommendedExtensions: (0, collections_1.unique)([
            ...parent.recommendedExtensions,
            ...(source.recommendedExtensions ?? []),
        ]),
        defaultModules: uniqueModules([
            ...parent.defaultModules,
            ...(source.defaultModules ?? []),
        ]),
    };
}
function withoutExtends(source) {
    return {
        id: source.id,
        label: source.label,
        description: source.description,
        recommendedPython: source.recommendedPython,
        compatibilityNote: source.compatibilityNote,
        runtimeDependencies: [...source.runtimeDependencies],
        devDependencies: [...source.devDependencies],
        folders: [...source.folders],
    };
}
function validateTemplateSource(value, sourceName) {
    if (!isRecord(value)) {
        throw new Error(`Template ${sourceName} is not a JSON object.`);
    }
    const requiredStrings = [
        "id",
        "label",
        "description",
        "recommendedPython",
    ];
    for (const key of requiredStrings) {
        if (typeof value[key] !== "string" || !value[key].trim()) {
            throw new Error(`Template ${sourceName} has invalid '${key}'.`);
        }
    }
    const requiredArrays = [
        "runtimeDependencies",
        "devDependencies",
        "folders",
    ];
    for (const key of requiredArrays) {
        if (!Array.isArray(value[key]) ||
            value[key].some((item) => typeof item !== "string")) {
            throw new Error(`Template ${sourceName} has invalid '${key}'.`);
        }
    }
    if (value.recommendedExtensions !== undefined &&
        (!Array.isArray(value.recommendedExtensions) ||
            value.recommendedExtensions.some((item) => typeof item !== "string"))) {
        throw new Error(`Template ${sourceName} has invalid 'recommendedExtensions'.`);
    }
    if (value.defaultModules !== undefined &&
        (!Array.isArray(value.defaultModules) ||
            value.defaultModules.some((item) => typeof item !== "string" ||
                !KNOWN_MODULE_IDS.has(item)))) {
        throw new Error(`Template ${sourceName} has invalid 'defaultModules'.`);
    }
    if (value.quartoRecommended !== undefined &&
        typeof value.quartoRecommended !== "boolean") {
        throw new Error(`Template ${sourceName} has invalid 'quartoRecommended'.`);
    }
    if (value.extends !== undefined && typeof value.extends !== "string") {
        throw new Error(`Template ${sourceName} has invalid 'extends'.`);
    }
    if (value.compatibilityNote !== undefined &&
        typeof value.compatibilityNote !== "string") {
        throw new Error(`Template ${sourceName} has invalid 'compatibilityNote'.`);
    }
    return value;
}
function uniqueModules(values) {
    return (0, collections_1.unique)(values);
}
function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
//# sourceMappingURL=templateRepository.js.map