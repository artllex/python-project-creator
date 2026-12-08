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
exports.recommendedExtensionIds = recommendedExtensionIds;
exports.offerRecommendedExtensionInstallation = offerRecommendedExtensionInstallation;
const vscode = __importStar(require("vscode"));
const collections_1 = require("./collections");
const processRunner_1 = require("./processRunner");
const wslRunner_1 = require("./wslRunner");
const EXTENSION_LABELS = {
    "databricks.databricks": "Databricks",
    "ms-python.python": "Python",
    "ms-toolsai.jupyter": "Jupyter",
    "charliermarsh.ruff": "Ruff",
    "quarto.quarto": "Quarto",
};
function recommendedExtensionIds(options) {
    return (0, collections_1.unique)([
        ...options.template.recommendedExtensions,
        ...(options.editor?.typeChecking ? ["ms-python.vscode-pylance"] : []),
        ...(options.editor?.debug ? ["ms-python.debugpy"] : []),
        ...(options.editor?.documents || options.editor?.web
            ? ["esbenp.prettier-vscode"]
            : []),
        ...(options.editor?.documents ? ["tamasfe.even-better-toml"] : []),
        ...options.modules.flatMap((module) => module.recommendedExtensions),
    ].map((value) => value.toLowerCase()));
}
async function offerRecommendedExtensionInstallation(target, options, output, token) {
    if (options.editor?.extensions === "recommend") {
        output.appendLine("Extension recommendations saved; installation was not selected.");
        return;
    }
    const recommendations = recommendedExtensionIds(options).map((id) => ({
        id,
        label: EXTENSION_LABELS[id] ?? id,
    }));
    const installed = await installedExtensionIds(target, output, token);
    if (!installed) {
        output.appendLine("Could not inspect installed VS Code extensions. Workspace recommendations were still generated.");
        return;
    }
    const missing = recommendations.filter((recommendation) => !installed.has(recommendation.id));
    if (missing.length === 0) {
        output.appendLine("All recommended VS Code extensions are installed.");
        return;
    }
    const list = missing
        .map((recommendation) => `â€˘ ${recommendation.label}`)
        .join("\n");
    const selection = options.editor?.extensions === "install"
        ? "Install recommended extensions"
        : await vscode.window.showInformationMessage(`Some recommended VS Code extensions are missing:\n\n${list}`, { modal: true }, "Install recommended extensions", "Not now");
    if (selection !== "Install recommended extensions") {
        output.appendLine("Recommended VS Code extension installation was skipped.");
        return;
    }
    const failed = [];
    let completed = 0;
    for (const recommendation of missing) {
        if (token.isCancellationRequested) {
            output.appendLine("Extension installation cancelled. Recommendations remain available.");
            break;
        }
        try {
            output.appendLine(`Installing VS Code extension: ${recommendation.id}`);
            if (target.kind === "windows") {
                await vscode.commands.executeCommand("workbench.extensions.installExtension", recommendation.id);
            }
            else {
                await installExtensionsInWsl(target, [recommendation.id], output, token);
            }
            completed++;
        }
        catch (error) {
            failed.push(recommendation.id);
            output.appendLine(`Could not install ${recommendation.id}: ${String(error)}`);
        }
    }
    output.appendLine(`Extension installation: ${completed}/${missing.length} completed. Installation does not verify activation or formatter runtimes.`);
    if (failed.length) {
        await vscode.window.showWarningMessage(`Could not install: ${failed.join(", ")}. Open Extensions and search @recommended to retry. Project creation has completed.`);
    }
}
async function installedExtensionIds(target, output, token) {
    if (target.kind === "windows") {
        return new Set(vscode.extensions.all.map((extension) => extension.id.toLowerCase()));
    }
    const script = String.raw `set -euo pipefail
command -v code >/dev/null 2>&1
code --list-extensions
`;
    try {
        const result = await (0, wslRunner_1.runWslScript)(target, script, [], output, token);
        return new Set(result.stdout
            .split(/\r?\n/)
            .map((value) => value.trim().toLowerCase())
            .filter(Boolean));
    }
    catch (error) {
        if (error instanceof processRunner_1.ProcessExecutionError) {
            return undefined;
        }
        throw error;
    }
}
async function installExtensionsInWsl(target, extensionIds, output, token) {
    const script = String.raw `set -euo pipefail
command -v code >/dev/null 2>&1
for extension_id in "$@"; do
  code --install-extension "$extension_id"
done
`;
    try {
        await (0, wslRunner_1.runWslScript)(target, script, extensionIds, output, token);
    }
    catch (error) {
        if (error instanceof processRunner_1.ProcessExecutionError) {
            throw new Error(`Could not install recommended extensions in ${target.distroName}. ` +
                "Ensure the VS Code 'code' command is available inside WSL.");
        }
        throw error;
    }
}
//# sourceMappingURL=vscodeExtensions.js.map