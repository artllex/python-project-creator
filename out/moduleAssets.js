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
exports.renderCi = void 0;
exports.writeModuleAssets = writeModuleAssets;
const databricksFiles_1 = require("./databricksFiles");
const moduleCatalog_1 = require("./moduleCatalog");
const vscode = __importStar(require("vscode"));
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const node_crypto_1 = require("node:crypto");
var ciWorkflow_1 = require("./ciWorkflow");
Object.defineProperty(exports, "renderCi", { enumerable: true, get: function () { return ciWorkflow_1.renderCi; } });
const ciWorkflow_2 = require("./ciWorkflow");
const digest = (text) => (0, node_crypto_1.createHash)("sha256").update(text).digest("hex");
async function writeModuleAssets(root, options, io) {
    if (options.modules.some((m) => m.id === "pyspark-local") &&
        options.modules.some((m) => m.id === "spark-connect"))
        throw new Error("Choose PySpark Local or Spark Connect Client, not both.");
    if (options.modules.some((m) => m.id === "databricks"))
        await (0, databricksFiles_1.planDatabricksFiles)(root, options.projectName, options.packageName, options.databricks, io);
    const files = {};
    if (options.modules.some((module) => module.id === "jupyter") &&
        !options.modules.some((module) => module.id === "databricks"))
        files["notebooks/start.ipynb"] =
            JSON.stringify({
                cells: [
                    {
                        cell_type: "code",
                        execution_count: null,
                        metadata: { vscode: { languageId: "python" } },
                        outputs: [],
                        source: [],
                    },
                ],
                metadata: {
                    kernelspec: {
                        name: "python3",
                        display_name: "Python 3",
                        language: "python",
                    },
                    language_info: { name: "python" },
                },
                nbformat: 4,
                nbformat_minor: 5,
            }, null, 1) + "\n";
    for (const module of options.modules) {
        if ((0, moduleCatalog_1.moduleMetadata)(module.id).assets) {
            const assets = JSON.parse((0, node_fs_1.readFileSync)((0, node_path_1.join)(__dirname, "..", "resources", "module-assets", module.id + ".json"), "utf8"));
            for (const [name, body] of Object.entries(assets))
                files[name.replaceAll("{{packageName}}", options.packageName)] =
                    body.replaceAll("{{packageName}}", options.packageName);
        }
    }
    if (options.modules.some((m) => m.id === "github-actions")) {
        const pin = await io.readText(vscode.Uri.joinPath(root, ".python-version"));
        const body = (0, ciWorkflow_2.renderCi)(options, pin.trim());
        files[".github/workflows/ci.yml"] =
            `# ppc:ci sha256=${digest(body)}\n` + body;
    }
    const variables = {
        "ai-openai": ["OPENAI_API_KEY"],
        "ai-gemini": ["GEMINI_API_KEY"],
        "ai-anthropic": ["ANTHROPIC_API_KEY"],
        "ai-azure-openai": [
            "AZURE_OPENAI_API_KEY",
            "AZURE_OPENAI_ENDPOINT",
            "OPENAI_API_VERSION",
        ],
    };
    const envLines = [
        ...new Set(options.modules.flatMap((module) => variables[module.id] ?? [])),
    ].map((key) => `${key}=`);
    if (options.template.ai?.kerasBackend)
        envLines.push(`KERAS_BACKEND=${options.template.ai.kerasBackend}`);
    if (envLines.length)
        files[".env.example"] =
            (files[".env.example"] ?? "") + "\n" + envLines.join("\n") + "\n";
    for (const [name, body] of Object.entries(files)) {
        const uri = vscode.Uri.joinPath(root, name), exists = await io.uriExists(uri);
        if (exists) {
            const current = await io.readText(uri);
            if (name === ".github/workflows/ci.yml") {
                const match = /^# ppc:ci sha256=([a-f0-9]{64})\r?\n/.exec(current);
                if (!match ||
                    digest(current.slice(match[0].length).replace(/\r\n/g, "\n")) !==
                        match[1])
                    continue;
            }
            else if (name === ".env.example") {
                const missing = body
                    .split("\n")
                    .filter((line) => line.includes("=") &&
                    !new RegExp(`^\\s*(?:export\\s+)?${line.split("=")[0]}\\s*=`, "m").test(current));
                if (missing.length)
                    await io.writeText(uri, current.trimEnd() + "\n" + missing.join("\n") + "\n");
                continue;
            }
            else
                continue;
        }
        await io.createDirectory(vscode.Uri.joinPath(root, ...name.split("/").slice(0, -1)));
        await io.writeText(uri, body);
    }
}
//# sourceMappingURL=moduleAssets.js.map