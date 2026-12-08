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
exports.defaultDatabricksOptions = exports.databricksExcludes = void 0;
exports.validateDatabricksName = validateDatabricksName;
exports.validateWorkspaceHost = validateWorkspaceHost;
exports.renderDatabricksConfig = renderDatabricksConfig;
exports.planDatabricksFiles = planDatabricksFiles;
exports.databricksExamples = databricksExamples;
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const vscode = __importStar(require("vscode"));
const yaml_1 = require("yaml");
const jsoncDocument_1 = require("./jsoncDocument");
exports.databricksExcludes = [
    ".git/**",
    ".vscode/**",
    ".venv/**",
    ".conda/**",
    ".databricks/**",
    "**/__pycache__/**",
    "**/.ipynb_checkpoints/**",
    ".pytest_cache/**",
    ".mypy_cache/**",
    ".ruff_cache/**",
    ".quarto/**",
    "_output/**",
    "build/**",
    "dist/**",
    "**/*.egg-info/**",
    ".coverage",
    "htmlcov/**",
    ".env",
    ".env.*",
    ".python-project-creator.json",
    ".pdm-python",
    "data/**",
    "models/**",
    "checkpoints/**",
    "*.pem",
    "*.key",
];
const defaultDatabricksOptions = (name) => ({
    bundleName: name.replace(/[^A-Za-z0-9_-]/g, "-").replace(/^[^A-Za-z0-9]+/, "") ||
        "python-project",
    target: "dev",
    extraExcludes: [],
    examples: false,
});
exports.defaultDatabricksOptions = defaultDatabricksOptions;
function validateDatabricksName(value) {
    return /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(value)
        ? undefined
        : "Use letters, digits, hyphens or underscores; start with a letter or digit.";
}
function validateWorkspaceHost(value) {
    if (!value)
        return undefined;
    try {
        const url = new URL(value);
        if (url.protocol === "https:" &&
            !url.username &&
            !url.password &&
            !url.search &&
            !url.hash &&
            url.pathname === "/")
            return undefined;
    }
    catch {
        /* Report a field validation error below. */
    }
    return "Enter only an HTTPS workspace URL, without credentials, query or path.";
}
function renderDatabricksConfig(options) {
    const nameError = validateDatabricksName(options.bundleName) ??
        validateDatabricksName(options.target);
    const hostError = validateWorkspaceHost(options.workspaceHost ?? "");
    if (nameError || hostError)
        throw new Error(nameError ?? hostError);
    if (options.extraExcludes.some((value) => !value.trim() || /[\r\n]/.test(value)))
        throw new Error("Each extra sync exclusion must be a non-empty single line.");
    return (0, yaml_1.stringify)({
        bundle: { name: options.bundleName },
        workspace: {
            root_path: "/Workspace/Users/${workspace.current_user.userName}/python-projects/${bundle.name}/${bundle.target}",
        },
        targets: {
            [options.target]: {
                mode: "development",
                default: true,
                ...(options.workspaceHost
                    ? { workspace: { host: options.workspaceHost } }
                    : {}),
            },
        },
        sync: {
            include: ["wheels/*.whl"],
            exclude: [...new Set([...exports.databricksExcludes, ...options.extraExcludes])],
        },
    });
}
// All writes go through the caller's staging/transaction; never execute Python or contact Databricks.
async function planDatabricksFiles(root, projectName, packageName, selected, io) {
    const options = selected ?? (0, exports.defaultDatabricksOptions)(projectName);
    const bundleUri = vscode.Uri.joinPath(root, "databricks.yml");
    const preservedBundle = await io.uriExists(bundleUri);
    if (preservedBundle) {
        const doc = (0, yaml_1.parseDocument)(await io.readText(bundleUri), {
            uniqueKeys: true,
        });
        if (doc.errors.length || !(0, yaml_1.isMap)(doc.contents))
            throw new Error("Existing databricks.yml is invalid YAML; no configuration was updated.");
        // Includes, resources, profiles, targets and sync policy remain entirely user-owned.
    }
    else
        await io.writeText(bundleUri, renderDatabricksConfig(options));
    const editor = vscode.Uri.joinPath(root, ".vscode");
    await io.createDirectory(editor);
    const settingsUri = vscode.Uri.joinPath(editor, "settings.json");
    const settings = (await io.uriExists(settingsUri))
        ? await io.readText(settingsUri)
        : "{}\n";
    await io.writeText(settingsUri, (0, jsoncDocument_1.mergeJsoncDefaults)(settings, {
        "databricks.python.environmentSetup": "manual",
    }));
    const extUri = vscode.Uri.joinPath(editor, "extensions.json");
    const ext = (await io.uriExists(extUri)) ? await io.readText(extUri) : "{}\n";
    await io.writeText(extUri, (0, jsoncDocument_1.mergeJsoncRecommendations)(ext, [
        "databricks.databricks",
        "ms-toolsai.jupyter",
    ]));
    const ignoreUri = vscode.Uri.joinPath(root, ".gitignore");
    const ignore = (await io.uriExists(ignoreUri))
        ? await io.readText(ignoreUri)
        : "";
    if (!ignore.split(/\r?\n/).includes(".databricks/"))
        await io.writeText(ignoreUri, ignore.trimEnd() + "\n\n# Databricks local state\n.databricks/\n");
    let examplesWritten = false;
    if (options.examples) {
        const files = databricksExamples(packageName);
        // Preserve the complete example set on collision rather than generate a broken half-example.
        let collision = false;
        for (const [name, text] of Object.entries(files)) {
            const uri = vscode.Uri.joinPath(root, name);
            if ((await io.uriExists(uri)) && (await io.readText(uri)) !== text)
                collision = true;
        }
        if (!collision) {
            for (const [name, text] of Object.entries(files)) {
                await io.createDirectory(vscode.Uri.joinPath(root, ...name.split("/").slice(0, -1)));
                await io.writeText(vscode.Uri.joinPath(root, name), text);
            }
            examplesWritten = true;
        }
    }
    return { preservedBundle, examplesWritten };
}
function databricksExamples(packageName) {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(packageName))
        throw new Error("Invalid example package name.");
    const files = JSON.parse((0, node_fs_1.readFileSync)((0, node_path_1.join)(__dirname, "..", "resources", "databricks-examples.json"), "utf8"));
    return Object.fromEntries(Object.entries(files).map(([name, body]) => [
        name.replaceAll("{{packageName}}", packageName),
        body.replaceAll("{{packageName}}", packageName),
    ]));
}
//# sourceMappingURL=databricksFiles.js.map