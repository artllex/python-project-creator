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
exports.editorTasks = editorTasks;
exports.editorLaunch = editorLaunch;
exports.planEditorFiles = planEditorFiles;
const editorTaskCatalog_1 = require("./editorTaskCatalog");
const managerPolicy_1 = require("./managerPolicy");
const jsoncDocument_1 = require("./jsoncDocument");
const vscode = __importStar(require("vscode"));
function editorTasks(target, options) {
    if (!options.editor?.tasks || options.localEnvironment === false)
        return [];
    const manager = options.projectManager ?? "poetry";
    const env = (0, managerPolicy_1.environmentFolder)(manager);
    const python = target.kind === "wsl"
        ? `${target.linuxPath}/${env}/bin/python`
        : `\${workspaceFolder}/${env}/${manager === "conda" ? "python.exe" : "Scripts/python.exe"}`;
    const tasks = [];
    const add = (name, command, args, check = false) => {
        const label = `PPC: ${name}`;
        tasks.push({
            label,
            type: "process",
            command,
            args,
            options: {
                cwd: "${workspaceFolder}",
                ...(options.template.ai?.kerasBackend
                    ? { env: { KERAS_BACKEND: options.template.ai.kerasBackend } }
                    : {}),
            },
            problemMatcher: [],
            ...(check ? { group: "test" } : {}),
            ...(target.kind === "wsl"
                ? {
                    windows: {
                        command: "wsl.exe",
                        args: [
                            "--distribution",
                            target.distroName,
                            "--cd",
                            target.linuxPath,
                            "--exec",
                            command,
                            ...args,
                        ],
                    },
                }
                : {}),
        });
        return label;
    };
    const tool = options.projectManagerExecutable ?? manager;
    const syncArgs = {
        uv: ["sync", "--locked", "--all-groups"],
        poetry: ["install"],
        pdm: ["sync", "-G", ":all"],
        hatch: ["dep", "sync"],
        conda: ["env", "update", "--prefix", ".conda", "--file", "environment.yml"],
    };
    const sync = add("Synchronize dependencies", tool, syncArgs[manager]);
    if (manager === "hatch" || manager === "conda") {
        const install = add("Install project package", python, [
            "-m",
            "pip",
            "install",
            "--no-deps",
            "--editable",
            ".",
        ]);
        tasks.push({
            label: "PPC: Install dependencies",
            dependsOrder: "sequence",
            dependsOn: [sync, install],
            problemMatcher: [],
        });
    }
    const checks = [];
    const selected = new Set(options.modules.map((m) => m.id));
    if (selected.has("ruff")) {
        checks.push(add("Ruff lint", python, ["-m", "ruff", "check", "."], true));
        checks.push(add("Check formatting", python, ["-m", "ruff", "format", "--check", "."], true));
        add("Format", python, ["-m", "ruff", "format", "."]);
    }
    if (selected.has("pytest"))
        checks.push(add("Tests", python, ["-m", "pytest"], true));
    if (selected.has("mypy"))
        checks.push(add("Type checks", python, ["-m", "mypy", `src/${options.packageName}`], true));
    if (options.template.id === "package")
        add("Build package", python, ["-m", "build"]);
    if (checks.length)
        tasks.push({
            label: "PPC: Check all",
            dependsOrder: "sequence",
            dependsOn: checks,
            problemMatcher: [],
            group: "test",
        });
    const wanted = new Set(options.editor.taskIds ?? editorTaskCatalog_1.editorTaskCatalog.map((entry) => entry.id));
    const allowed = new Set(editorTaskCatalog_1.editorTaskCatalog
        .filter((entry) => wanted.has(entry.id))
        .map((entry) => entry.label));
    if (allowed.has("PPC: Install dependencies") &&
        tasks.some((task) => task.label === "PPC: Install dependencies")) {
        allowed.add("PPC: Synchronize dependencies");
        allowed.add("PPC: Install project package");
    }
    const filtered = tasks.filter((task) => allowed.has(task.label));
    const all = filtered.find((task) => task.label === "PPC: Check all");
    if (all)
        all.dependsOn = all.dependsOn.filter((label) => allowed.has(label));
    return filtered
        .filter((task) => task !== all || all.dependsOn.length > 0)
        .map((task) => ({
        ...task,
        detail: editorTaskCatalog_1.editorTaskCatalog.find((entry) => entry.label === task.label)
            .detail,
    }));
}
function editorLaunch(options) {
    return options.localEnvironment !== false && options.editor?.debug
        ? [
            {
                name: "PPC: Python current file",
                type: "debugpy",
                request: "launch",
                program: "${file}",
                cwd: "${workspaceFolder}",
                console: "integratedTerminal",
                justMyCode: true,
                ...(options.template.ai?.kerasBackend
                    ? { env: { KERAS_BACKEND: options.template.ai.kerasBackend } }
                    : {}),
            },
        ]
        : [];
}
async function planEditorFiles(target, options, io) {
    if (!options.editor?.tasks && !options.editor?.debug)
        return;
    const stateUri = vscode.Uri.joinPath(target.projectUri, ".vscode", ".python-project-creator-editor.json");
    const state = (await io.uriExists(stateUri))
        ? (0, jsoncDocument_1.parseJsoncObject)(await io.readText(stateUri))
        : { schemaVersion: 1 };
    if (state.schemaVersion !== 1)
        throw new Error("Invalid editor generation state.");
    for (const [file, version, key, entries, identity] of [
        ["tasks.json", "2.0.0", "tasks", editorTasks(target, options), "label"],
        ["launch.json", "0.2.0", "configurations", editorLaunch(options), "name"],
    ]) {
        if (!entries.length)
            continue;
        const uri = vscode.Uri.joinPath(target.projectUri, ".vscode", file);
        const exists = await io.uriExists(uri);
        const current = exists ? await io.readText(uri) : "{}\n";
        const existingVersion = (0, jsoncDocument_1.parseJsoncObject)(current).version;
        if (existingVersion !== undefined && existingVersion !== version)
            throw new Error(`Unsupported ${file} version; no configuration was updated.`);
        const owned = state[file] ?? {};
        if (!owned ||
            typeof owned !== "object" ||
            Array.isArray(owned) ||
            Object.values(owned).some((hash) => typeof hash !== "string" || !/^[a-f0-9]{64}$/.test(hash)))
            throw new Error("Invalid editor entry ownership state.");
        const previousHashes = (0, jsoncDocument_1.jsoncEntryHashes)(current, key, identity);
        let updated = (0, jsoncDocument_1.mergeJsoncNamedEntries)((0, jsoncDocument_1.mergeJsoncDefaults)(current, { version }), key, identity, entries, owned);
        if (!exists)
            updated = JSON.stringify({ version, [key]: entries }, null, 2) + "\n";
        const hashes = (0, jsoncDocument_1.jsoncEntryHashes)(updated, key, identity);
        // Record only newly added entries and entries already owned without manual changes.
        state[file] = Object.fromEntries(entries.flatMap((entry) => {
            const name = entry[identity];
            return !previousHashes[name] ||
                previousHashes[name] === owned[name]
                ? [[name, hashes[name]]]
                : [];
        }));
        if (updated !== current)
            await io.writeText(uri, updated);
    }
    await io.writeText(stateUri, JSON.stringify(state, null, 2) + "\n");
}
//# sourceMappingURL=editorTasks.js.map