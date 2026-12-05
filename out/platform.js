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
exports.createProjectTarget = createProjectTarget;
exports.toVscodeWorkspaceUri = toVscodeWorkspaceUri;
const vscode = __importStar(require("vscode"));
const WSL_UNC_PATTERN = /^\\\\(?:wsl\.localhost|wsl\$)\\([^\\]+)(\\.*)?$/i;
function createProjectTarget(projectUri) {
    if (projectUri.scheme === "vscode-remote") {
        const match = /^wsl\+([^\/\\]+)$/i.exec(projectUri.authority);
        if (!match || !projectUri.path.startsWith("/")) {
            throw new Error("Only Remote WSL workspaces are supported.");
        }
        return {
            kind: "wsl",
            projectUri,
            distroName: match[1],
            linuxPath: projectUri.path,
            uncPath: "\\\\wsl.localhost\\" +
                match[1] +
                projectUri.path.replaceAll("/", "\\"),
        };
    }
    if (projectUri.scheme !== "file") {
        throw new Error(`Unsupported project location scheme: ${projectUri.scheme}. ` +
            "Select a Windows folder or a WSL folder through \\wsl.localhost.");
    }
    const match = WSL_UNC_PATTERN.exec(projectUri.fsPath);
    if (!match) {
        return {
            kind: "windows",
            projectUri,
            projectPath: projectUri.fsPath,
        };
    }
    const distroName = match[1];
    const windowsTail = match[2] ?? "";
    const linuxPath = windowsTail.replaceAll("\\", "/") || "/";
    return {
        kind: "wsl",
        projectUri,
        uncPath: projectUri.fsPath,
        distroName,
        linuxPath,
    };
}
function toVscodeWorkspaceUri(target) {
    if (target.kind === "windows") {
        return target.projectUri;
    }
    return vscode.Uri.from({
        scheme: "vscode-remote",
        authority: `wsl+${target.distroName}`,
        path: target.linuxPath,
    });
}
//# sourceMappingURL=platform.js.map