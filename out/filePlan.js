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
exports.ProjectFilePlan = exports.workspaceAccess = void 0;
const vscode = __importStar(require("vscode"));
const workspaceFs_1 = require("./workspaceFs");
exports.workspaceAccess = {
    deleteFile: async (uri) => {
        await vscode.workspace.fs.delete(uri, {
            recursive: false,
            useTrash: false,
        });
    },
    readText: workspaceFs_1.readText,
    writeText: workspaceFs_1.writeText,
    uriExists: workspaceFs_1.uriExists,
    stat: workspaceFs_1.statIfExists,
    createDirectory: async (uri) => {
        await vscode.workspace.fs.createDirectory(uri);
    },
};
async function optionalText(uri) {
    try {
        return await (0, workspaceFs_1.readText)(uri);
    }
    catch (error) {
        if ((0, workspaceFs_1.isNotFoundError)(error))
            return undefined;
        throw error;
    }
}
// Planning uses an overlay: later generators see earlier planned files, without touching disk.
class ProjectFilePlan {
    files = new Map();
    directories = new Map();
    async snapshot(uri) {
        const key = uri.toString();
        let file = this.files.get(key);
        if (!file) {
            file = { uri, before: await optionalText(uri) };
            this.files.set(key, file);
        }
        return file;
    }
    async readText(uri) {
        const file = await this.snapshot(uri);
        if (file.deleted)
            throw new Error(`Missing project file: ${uri.toString()}`);
        const text = file.after ?? file.before;
        if (text === undefined)
            throw new Error(`Missing project file: ${uri.toString()}`);
        return text;
    }
    async writeText(uri, content) {
        const file = await this.snapshot(uri);
        file.after = content;
        file.deleted = false;
    }
    async deleteFile(uri) {
        (await this.snapshot(uri)).deleted = true;
    }
    async createDirectory(uri) {
        this.directories.set(uri.toString(), uri);
    }
    async uriExists(uri) {
        return (await this.stat(uri)) !== undefined;
    }
    async stat(uri) {
        const file = this.files.get(uri.toString());
        if (file?.deleted)
            return undefined;
        const type = this.directories.has(uri.toString())
            ? 2
            : file?.after !== undefined
                ? 1
                : undefined;
        return type === undefined
            ? (0, workspaceFs_1.statIfExists)(uri)
            : { type, ctime: 0, mtime: 0, size: 0 };
    }
    async apply() {
        const files = [...this.files.values()];
        const assertUnchanged = async (file) => {
            if ((await optionalText(file.uri)) !== file.before)
                throw new Error(`Project file changed during planning; retry after reviewing: ${file.uri.toString()}`);
        };
        // Validate every input before the first write, including README generation state.
        for (const file of files)
            await assertUnchanged(file);
        const applied = [];
        try {
            for (const directory of this.directories.values())
                await vscode.workspace.fs.createDirectory(directory);
            for (const file of files) {
                if (!file.deleted &&
                    (file.after === undefined || file.after === file.before))
                    continue;
                await assertUnchanged(file);
                // Include this write in rollback even if a provider fails after partially writing it.
                applied.push(file);
                if (file.deleted)
                    await vscode.workspace.fs.delete(file.uri, {
                        recursive: false,
                        useTrash: false,
                    });
                else
                    await (0, workspaceFs_1.writeText)(file.uri, file.after);
            }
        }
        catch (error) {
            const failures = [];
            for (const file of applied.reverse()) {
                try {
                    const current = await optionalText(file.uri);
                    if (current === file.before)
                        continue;
                    if (current !== (file.deleted ? undefined : file.after)) {
                        failures.push(file.uri.toString());
                        continue;
                    }
                    if (file.before === undefined)
                        await vscode.workspace.fs.delete(file.uri, {
                            recursive: false,
                            useTrash: false,
                        });
                    else
                        await (0, workspaceFs_1.writeText)(file.uri, file.before);
                }
                catch {
                    failures.push(file.uri.toString());
                }
            }
            if (failures.length)
                throw new Error(`Project update failed; these files need review: ${failures.join(", ")}`, { cause: error });
            throw error;
        }
    }
}
exports.ProjectFilePlan = ProjectFilePlan;
//# sourceMappingURL=filePlan.js.map