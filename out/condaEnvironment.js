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
exports.nativeRequirement = nativeRequirement;
exports.condaRequirements = condaRequirements;
exports.validateCondaSpecification = validateCondaSpecification;
exports.planCondaSpecification = planCondaSpecification;
exports.createCondaEnvironment = createCondaEnvironment;
const asyncPool_1 = require("./asyncPool");
const vscode = __importStar(require("vscode"));
const processRunner_1 = require("./processRunner");
const { parse } = require("smol-toml");
const yaml_1 = require("yaml");
const tooling_1 = require("./tooling");
const workspaceFs_1 = require("./workspaceFs");
const tomlDocument_1 = require("./tomlDocument");
function nativeRequirement(value) {
    const match = /^([a-zA-Z0-9][a-zA-Z0-9._-]*)(\s*(?:[<>=!~]=?\s*\d[^;@\[\] ]*(?:\s*,\s*[<>=!~]=?\s*\d[^;@\[\] ]*)*)?)$/.exec(value.trim());
    const names = { build: "python-build" };
    return match
        ? (names[match[1].toLowerCase()] ?? match[1]) + match[2].replace(/\s/g, "")
        : undefined;
}
function condaRequirements(pyproject) {
    const parsed = parse(pyproject);
    const groups = parsed["dependency-groups"] ?? {};
    function expand(name, seen) {
        if (seen.includes(name))
            throw new Error("Cyclic dependency group in Conda configuration.");
        if (!Array.isArray(groups[name]))
            throw new Error("Missing dependency group: " + name);
        return groups[name].flatMap((item) => {
            if (typeof item === "string")
                return [item];
            if (item && typeof item["include-group"] === "string")
                return expand(item["include-group"], [...seen, name]);
            throw new Error("Unsupported dependency group entry in Conda configuration.");
        });
    }
    return [...parsed.project.dependencies, ...expand("dev", [])];
}
function validateCondaSpecification(current, resolvedVersion) {
    const doc = (0, yaml_1.parseDocument)(current, { uniqueKeys: true });
    if (doc.errors.length || !(0, yaml_1.isMap)(doc.contents))
        throw new Error("Invalid environment.yml; no environment configuration was overwritten.");
    const dependencies = doc.get("dependencies", true);
    if (!(0, yaml_1.isSeq)(dependencies))
        throw new Error("environment.yml must contain a dependencies sequence.");
    const channels = doc.get("channels");
    if (!(0, yaml_1.isSeq)(channels) ||
        channels.items.some((item) => String(item) !== "conda-forge"))
        throw new Error("This Conda adapter currently requires the explicit conda-forge channel. Existing channels were preserved; reconcile them before retrying.");
    const existing = new Set(dependencies.items
        .filter((item) => !(0, yaml_1.isMap)(item))
        .map((item) => String(item)
        .split(/[=<>!\s]/)[0]
        .toLowerCase()
        .replace(/[-_.]+/g, "-")));
    for (const item of dependencies.items) {
        if ((0, yaml_1.isMap)(item) && item.has("pip")) {
            const pip = item.get("pip", true);
            if (!(0, yaml_1.isSeq)(pip))
                throw new Error("Invalid pip dependency list in environment.yml.");
            for (const dependency of pip.items) {
                const name = (0, tomlDocument_1.dependencyName)(String(dependency));
                if (name)
                    existing.add(name);
            }
        }
    }
    const variables = doc.get("variables", true);
    if (variables !== undefined && !(0, yaml_1.isMap)(variables))
        throw new Error("environment.yml variables must be a mapping.");
    if ((0, yaml_1.isMap)(variables) &&
        variables.has("PYTHONNOUSERSITE") &&
        String(variables.get("PYTHONNOUSERSITE")) !== "1")
        throw new Error("Conda requires PYTHONNOUSERSITE=1 to isolate user packages. Existing setting was preserved.");
    doc.setIn(["variables", "PYTHONNOUSERSITE"], "1");
    const pythonSpec = dependencies.items
        .filter((item) => !(0, yaml_1.isMap)(item))
        .map(String)
        .find((item) => /^python(?:[=<>! ]|$)/.test(item));
    if (pythonSpec &&
        pythonSpec.replace(/\s/g, "") !== `python=${resolvedVersion}`)
        throw new Error("Conda Python pin differs from the project manifest. Reconcile environment.yml first.");
    if (!existing.has("python"))
        dependencies.add(`python=${resolvedVersion}`);
    if (!existing.has("pip"))
        dependencies.add("pip");
    return { doc, dependencies, existing };
}
async function planCondaSpecification(current, requirements, resolvedVersion, isAvailable, approvePyPi) {
    const { doc, dependencies, existing } = validateCondaSpecification(current, resolvedVersion);
    const pyPI = [];
    const pending = [];
    for (const requirement of requirements) {
        const name = (0, tomlDocument_1.dependencyName)(requirement);
        if (!name)
            throw new Error(`Unsupported dependency: ${requirement}`);
        const native = nativeRequirement(requirement);
        const nativeName = native
            ?.split(/[=<>!\s]/)[0]
            .toLowerCase()
            .replace(/[-_.]+/g, "-");
        if (existing.has(name) || (nativeName && existing.has(nativeName)))
            continue; // User-managed constraints take precedence.
        pending.push({ requirement, native });
        existing.add(name);
    }
    // Only metadata searches run concurrently; package installation and file changes remain ordered.
    const available = await (0, asyncPool_1.mapConcurrent)(pending, 3, (entry) => entry.native ? isAvailable(entry.native) : Promise.resolve(false));
    pending.forEach((entry, index) => {
        if (available[index])
            dependencies.add(entry.native);
        else
            pyPI.push(entry.requirement);
    });
    if (pyPI.length) {
        const approved = await approvePyPi(pyPI);
        if (!approved)
            throw new Error("PyPI fallback was not approved. Conda configuration was not changed.");
        let pipMap = dependencies.items.find((item) => (0, yaml_1.isMap)(item) && item.has("pip"));
        if (!pipMap) {
            dependencies.add(doc.createNode({ pip: [] }));
            pipMap = dependencies.items.at(-1);
        }
        if (!(0, yaml_1.isMap)(pipMap) || !(0, yaml_1.isSeq)(pipMap.get("pip", true)))
            throw new Error("Invalid pip dependency list in environment.yml.");
        const sequence = pipMap.get("pip", true);
        const names = new Set(sequence.items.map((item) => (0, tomlDocument_1.dependencyName)(String(item))));
        for (const requirement of pyPI)
            if (!names.has((0, tomlDocument_1.dependencyName)(requirement)))
                sequence.add(requirement);
    }
    return doc.toString();
}
async function createCondaEnvironment(options, target, runtime, executable, output, token) {
    const root = target.projectUri;
    const pyproject = await (0, workspaceFs_1.readText)(vscode.Uri.joinPath(root, "pyproject.toml"));
    const requirements = condaRequirements(pyproject);
    const uri = vscode.Uri.joinPath(root, "environment.yml");
    const current = (await (0, workspaceFs_1.uriExists)(uri))
        ? await (0, workspaceFs_1.readText)(uri)
        : "channels:\n  - conda-forge\ndependencies: []\n";
    const run = (args) => (0, tooling_1.runTarget)(target, executable, args, output, token, (0, tooling_1.projectPath)(target));
    const planned = await planCondaSpecification(current, requirements, runtime.resolvedVersion, async (requirement) => {
        try {
            const found = JSON.parse((await run([
                "search",
                "--json",
                "--override-channels",
                "--channel",
                "conda-forge",
                requirement,
            ])).stdout);
            return Object.values(found).some((value) => Array.isArray(value) && value.length > 0);
        }
        catch (error) {
            if (error instanceof processRunner_1.ProcessExecutionError &&
                /PackagesNotFoundError/.test(error.result.stdout))
                return false;
            throw error;
        }
    }, async (requirements) => (await vscode.window.showWarningMessage(`These requirements need PyPI inside the Conda environment: ${requirements.join(", ")}. Use pip for these packages?`, { modal: true }, "Use PyPI packages")) === "Use PyPI packages");
    // Conda is the owner of the interpreter and native packages. Files-only
    // creates Python+pip only and retains the full desired environment spec.
    const prefix = `${(0, tooling_1.projectPath)(target)}/.conda`;
    const exists = await (0, workspaceFs_1.uriExists)(vscode.Uri.joinPath(root, ".conda", "conda-meta", "history"));
    if (options.actions.installPackages) {
        await (0, workspaceFs_1.writeText)(uri, planned);
        await run([
            "env",
            exists ? "update" : "create",
            ...(exists ? [] : ["--yes"]),
            "--prefix",
            prefix,
            "--file",
            "environment.yml",
        ]);
        await run([
            "env",
            "config",
            "vars",
            "set",
            "--prefix",
            prefix,
            "PYTHONNOUSERSITE=1",
        ]);
        await run([
            "run",
            "--no-capture-output",
            "--prefix",
            prefix,
            "python",
            "-m",
            "pip",
            "install",
            "--no-deps",
            "--editable",
            ".",
        ]);
    }
    else {
        if (!exists)
            await run([
                "create",
                "--yes",
                "--override-channels",
                "--channel",
                "conda-forge",
                "--prefix",
                prefix,
                `python=${runtime.resolvedVersion}`,
                "pip",
            ]);
        await (0, workspaceFs_1.writeText)(uri, planned);
        output.appendLine("Conda created Python only. Run conda env update --prefix .conda --file environment.yml to install the declared packages. The current lock snapshot covers installed packages, not the uninstalled specification.");
    }
    if (!options.actions.installPackages)
        await run([
            "env",
            "config",
            "vars",
            "set",
            "--prefix",
            prefix,
            "PYTHONNOUSERSITE=1",
        ]);
    const snapshot = await run(["list", "--prefix", prefix, "--explicit"]);
    const pipSnapshot = await run([
        "run",
        "--no-capture-output",
        "--prefix",
        prefix,
        "python",
        "-m",
        "pip",
        "freeze",
        "--all",
    ]);
    const envDirectory = vscode.Uri.joinPath(root, "environment");
    await vscode.workspace.fs.createDirectory(envDirectory);
    await (0, workspaceFs_1.writeText)(vscode.Uri.joinPath(envDirectory, "conda-explicit.txt"), snapshot.stdout);
    await (0, workspaceFs_1.writeText)(vscode.Uri.joinPath(envDirectory, "pip-snapshot.txt"), pipSnapshot.stdout);
}
//# sourceMappingURL=condaEnvironment.js.map