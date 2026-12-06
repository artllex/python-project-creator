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
exports.GuideOwnership = void 0;
const node_crypto_1 = require("node:crypto");
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const vscode = __importStar(require("vscode"));
const hash = (value) => (0, node_crypto_1.createHash)("sha256").update(value.replace(/\r\n/g, "\n")).digest("hex");
const legacyTemplates = JSON.parse((0, node_fs_1.readFileSync)((0, node_path_1.join)(__dirname, "..", "resources", "guide-baselines.json"), "utf8"));
// Store ownership outside the readable guides. Unknown or edited files are never adopted.
class GuideOwnership {
    uri;
    io;
    preserved = new Set();
    hashes = {};
    constructor(uri, io) {
        this.uri = uri;
        this.io = io;
    }
    static async load(root, io) {
        const state = new GuideOwnership(vscode.Uri.joinPath(root, ".vscode", ".python-project-creator-guides.json"), io);
        if (await io.uriExists(state.uri)) {
            let value;
            try {
                value = JSON.parse(await io.readText(state.uri));
            }
            catch {
                throw new Error("Invalid guide generation state. Review .vscode/.python-project-creator-guides.json before refreshing.");
            }
            if (!value || typeof value !== "object" || Array.isArray(value))
                throw new Error("Invalid guide generation state.");
            const record = value;
            if (record.schemaVersion !== 1 ||
                !record.hashes ||
                typeof record.hashes !== "object" ||
                Array.isArray(record.hashes))
                throw new Error("Invalid guide generation state.");
            for (const [path, digest] of Object.entries(record.hashes)) {
                if (!/^[a-zA-Z0-9_./-]+\.md$/.test(path) ||
                    path.startsWith("/") ||
                    path.split("/").includes("..") ||
                    typeof digest !== "string" ||
                    !/^[a-f0-9]{64}$/.test(digest))
                    throw new Error("Invalid guide generation state.");
                state.hashes[path] = digest;
            }
        }
        return state;
    }
    canReplace(path, current, next, id, values = {}) {
        if (hash(current) === hash(next) || this.hashes[path] === hash(current))
            return true;
        // Only the exact previously shipped text is eligible for a first upgrade.
        const legacy = id && legacyTemplates[id];
        const replace = typeof legacy === "string" &&
            hash(current) ===
                hash(legacy.replace(/\{\{(\w+)\}\}/g, (_match, key) => values[key] ?? _match));
        if (!replace)
            this.preserved.add(path);
        return replace;
    }
    record(path, content) {
        this.hashes[path] = hash(content);
    }
    async save() {
        await this.io.createDirectory(vscode.Uri.joinPath(this.uri, ".."));
        await this.io.writeText(this.uri, JSON.stringify({ schemaVersion: 1, hashes: this.hashes }, null, 2) + "\n");
    }
}
exports.GuideOwnership = GuideOwnership;
//# sourceMappingURL=guideOwnership.js.map