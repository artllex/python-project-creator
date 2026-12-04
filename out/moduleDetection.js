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
exports.detectExistingModules = detectExistingModules;
const vscode = __importStar(require("vscode"));
const workspaceFs_1 = require("./workspaceFs");
const DETECTORS = [
    {
        id: "ruff",
        matchesPyproject: (content) => content.includes('"ruff"') || content.includes("[tool.ruff]"),
    },
    {
        id: "pytest",
        matchesPyproject: (content) => content.includes('"pytest"') ||
            content.includes('"pytest-cov"') ||
            content.includes("[tool.pytest.ini_options]"),
    },
    {
        id: "mypy",
        matchesPyproject: (content) => content.includes('"mypy"') || content.includes("[tool.mypy]"),
    },
    {
        id: "pre-commit",
        matchesPyproject: (content) => content.includes('"pre-commit"'),
        markerFiles: [".pre-commit-config.yaml"],
    },
    {
        id: "jupyter",
        matchesPyproject: (content) => content.includes('"jupyterlab"') || content.includes('"ipykernel"'),
    },
    {
        id: "quarto",
        markerFiles: ["_quarto.yml"],
    },
    {
        id: "sqlalchemy",
        matchesPyproject: (content) => content.includes('"sqlalchemy"'),
    },
];
async function detectExistingModules(rootUri, pyproject, allModules) {
    const available = new Set(allModules.map((module) => module.id));
    const lower = pyproject.toLowerCase();
    const detected = [];
    for (const detector of DETECTORS) {
        if (!available.has(detector.id)) {
            continue;
        }
        const pyprojectMatch = detector.matchesPyproject?.(lower) ?? false;
        const fileMatch = await anyMarkerExists(rootUri, detector.markerFiles ?? []);
        if (pyprojectMatch || fileMatch) {
            detected.push(detector.id);
        }
    }
    return detected;
}
async function anyMarkerExists(rootUri, relativePaths) {
    for (const relativePath of relativePaths) {
        const uri = vscode.Uri.joinPath(rootUri, ...relativePath.split("/"));
        if (await (0, workspaceFs_1.uriExists)(uri)) {
            return true;
        }
    }
    return false;
}
//# sourceMappingURL=moduleDetection.js.map