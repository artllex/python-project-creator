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
exports.readText = readText;
exports.writeText = writeText;
exports.statIfExists = statIfExists;
exports.uriExists = uriExists;
exports.deleteIfExists = deleteIfExists;
exports.isRecord = isRecord;
exports.isNotFoundError = isNotFoundError;
const vscode = __importStar(require("vscode"));
const encoder = new TextEncoder();
const decoder = new TextDecoder();
async function readText(uri) {
    return decoder.decode(await vscode.workspace.fs.readFile(uri));
}
async function writeText(uri, content) {
    await vscode.workspace.fs.writeFile(uri, encoder.encode(content));
}
async function statIfExists(uri) {
    try {
        return await vscode.workspace.fs.stat(uri);
    }
    catch (error) {
        if (isNotFoundError(error))
            return undefined;
        throw error;
    }
}
async function uriExists(uri) {
    return (await statIfExists(uri)) !== undefined;
}
async function deleteIfExists(uri) {
    try {
        await vscode.workspace.fs.delete(uri, {
            recursive: true,
            useTrash: false,
        });
    }
    catch {
        // Best-effort cleanup must not hide the original project creation error.
    }
}
function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isNotFoundError(error) {
    if (error instanceof vscode.FileSystemError) {
        return error.code === "FileNotFound";
    }
    return (typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error.code === "ENOENT" ||
            error.code === "FileNotFound"));
}
//# sourceMappingURL=workspaceFs.js.map