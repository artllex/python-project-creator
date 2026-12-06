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
const tomlDocument_1 = require("./tomlDocument");
const DETECTORS = [
    {
        id: "github-actions",
        markerFiles: ["docs/guides/capabilities/github-actions.md"],
    },
    {
        id: "pyspark-local",
        packages: ["pyspark"],
        markerFiles: ["docs/guides/capabilities/pyspark-local.md"],
    },
    {
        id: "spark-connect",
        packages: ["pyspark-client"],
        markerFiles: ["docs/guides/capabilities/spark-connect.md"],
    },
    { id: "rest-api", markerFiles: ["docs/guides/capabilities/rest-api.md"] },
    {
        id: "http-client",
        markerFiles: ["docs/guides/capabilities/http-client.md"],
    },
    { id: "smtp-email", markerFiles: ["docs/guides/capabilities/smtp-email.md"] },
    { id: "ruff", packages: ["ruff"], sections: ["tool.ruff", "tool.ruff.lint"] },
    {
        id: "pytest",
        packages: ["pytest", "pytest-cov"],
        sections: ["tool.pytest.ini_options"],
    },
    { id: "mypy", packages: ["mypy"], sections: ["tool.mypy"] },
    {
        id: "pre-commit",
        packages: ["pre-commit"],
        markerFiles: [".pre-commit-config.yaml"],
    },
    { id: "jupyter", packages: ["jupyterlab", "ipykernel"] },
    { id: "quarto", markerFiles: ["_quarto.yml"] },
    { id: "sqlalchemy", packages: ["sqlalchemy"] },
];
async function detectExistingModules(rootUri, pyproject, allModules) {
    const available = new Set(allModules.map((module) => module.id));
    const names = new Set([
        ...(0, tomlDocument_1.readTomlStringArray)(pyproject, "project", "dependencies"),
        ...(0, tomlDocument_1.readTomlStringArray)(pyproject, "dependency-groups", "dev"),
    ].map(tomlDocument_1.dependencyName));
    const detected = [];
    for (const detector of DETECTORS) {
        if (!available.has(detector.id)) {
            continue;
        }
        const pyprojectMatch = (detector.packages?.some((pkg) => names.has(pkg)) ?? false) ||
            (detector.sections?.some((section) => (0, tomlDocument_1.hasTomlSection)(pyproject, section)) ??
                false);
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