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
const yaml_1 = require("yaml");
const moduleCatalog_1 = require("./moduleCatalog");
const workspaceFs_1 = require("./workspaceFs");
const tomlDocument_1 = require("./tomlDocument");
// Documentation is descriptive, not evidence that a functional module exists.
async function detectExistingModules(rootUri, pyproject, allModules) {
    const names = new Set([
        ...(0, tomlDocument_1.readTomlStringArray)(pyproject, "project", "dependencies"),
        ...(0, tomlDocument_1.readTomlStringArray)(pyproject, "dependency-groups", "dev"),
    ].map(tomlDocument_1.dependencyName));
    const packageName = (0, tomlDocument_1.inferPoetryPackageInclude)(pyproject) ??
        (0, tomlDocument_1.readTomlStringFromSection)(pyproject, "project", "name")?.replace(/[-.]+/g, "_");
    const detected = [];
    for (const module of allModules) {
        const rule = (0, moduleCatalog_1.moduleMetadata)(module.id).detection;
        const dependencyMatch = rule.packages?.some((name) => names.has(name)) ?? false;
        const sectionMatch = rule.sections?.some((section) => (0, tomlDocument_1.hasTomlSection)(pyproject, section)) ??
            false;
        let fileMatch = false;
        for (const path of rule.markerFiles ?? []) {
            if (await (0, workspaceFs_1.uriExists)(vscode.Uri.joinPath(rootUri, path))) {
                fileMatch = true;
                break;
            }
        }
        if (rule.pythonFile &&
            (!rule.allPackages || rule.allPackages.every((name) => names.has(name)))) {
            const paths = ["src/" + rule.pythonFile, rule.pythonFile];
            if (packageName && /^[A-Za-z_][A-Za-z0-9_]*$/.test(packageName))
                paths.push(`src/${packageName}/${rule.pythonFile}`, `${packageName}/${rule.pythonFile}`);
            for (const path of paths) {
                const uri = vscode.Uri.joinPath(rootUri, path);
                if (!(await (0, workspaceFs_1.uriExists)(uri)))
                    continue;
                const content = await (0, workspaceFs_1.readText)(uri);
                const symbol = rule.symbol;
                if (new RegExp(`^(?:async +)?def +${symbol}\\b|^${symbol}\\s*=`, "m").test(content)) {
                    fileMatch = true;
                    break;
                }
            }
        }
        if (rule.workflow) {
            const workflows = vscode.Uri.joinPath(rootUri, ".github", "workflows");
            if (await (0, workspaceFs_1.uriExists)(workflows)) {
                for (const [name, type] of await vscode.workspace.fs.readDirectory(workflows)) {
                    if (type !== vscode.FileType.File || !/\.ya?ml$/i.test(name))
                        continue;
                    const doc = (0, yaml_1.parseDocument)(await (0, workspaceFs_1.readText)(vscode.Uri.joinPath(workflows, name)));
                    if (doc.errors.length)
                        throw new Error(`Invalid GitHub Actions workflow: ${name}`);
                    if ((0, yaml_1.isMap)(doc.get("jobs", true)))
                        fileMatch = true;
                }
            }
        }
        if (dependencyMatch || sectionMatch || fileMatch)
            detected.push(module.id);
    }
    return detected;
}
//# sourceMappingURL=moduleDetection.js.map