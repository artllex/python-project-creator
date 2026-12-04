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
exports.createProjectEnvironment = createProjectEnvironment;
const vscode = __importStar(require("vscode"));
const poetryEnvironment_1 = require("./poetryEnvironment");
const uvProjectEnvironment_1 = require("./uvProjectEnvironment");
const tooling_1 = require("./tooling");
const workspaceFs_1 = require("./workspaceFs");
const pythonProviders_1 = require("./pythonProviders");
const condaEnvironment_1 = require("./condaEnvironment");
async function createProjectEnvironment(options, target, runtime, executable, output, token) {
    const manager = options.projectManager ?? "poetry";
    const python = (0, tooling_1.environmentPython)(target, manager);
    const exists = await (0, workspaceFs_1.uriExists)(vscode.Uri.joinPath(target.projectUri, manager === "conda" ? ".conda" : ".venv"));
    if (exists)
        await (0, pythonProviders_1.inspectInterpreter)(python, runtime.resolvedVersion, target, output, token);
    if (manager === "poetry") {
        await (0, poetryEnvironment_1.createPoetryEnvironment)(options, target, runtime, executable, output, token);
    }
    else if (manager === "uv") {
        await (0, uvProjectEnvironment_1.createUvProjectEnvironment)(options, target, { ...runtime, uvExecutable: executable }, output, token);
    }
    else if (manager === "conda") {
        await (0, condaEnvironment_1.createCondaEnvironment)(options, target, runtime, executable, output, token);
    }
    else {
        const env = manager === "pdm"
            ? {
                PDM_IGNORE_ACTIVE_VENV: "1",
                PDM_CHECK_UPDATE: "false",
                PDM_NON_INTERACTIVE: "1",
            }
            : { HATCH_PYTHON: runtime.executable, HATCH_INTERACTIVE: "false" };
        const run = (args) => (0, tooling_1.runTarget)(target, executable, args, output, token, (0, tooling_1.projectPath)(target), env);
        if (manager === "pdm") {
            await run(["config", "--local", "venv.in_project", "true"]);
            await run(["config", "--local", "python.use_venv", "true"]);
            if (!exists)
                await run(["venv", "create", "--with", "venv", runtime.executable]);
            await run(["use", "--first", "--no-version-file", python]);
            await run(["lock", "-G", ":all"]);
            if (options.actions.installPackages)
                await run(["sync", "-G", ":all"]);
        }
        else {
            // Creating only the empty environment avoids installing packages when
            // the user selected files only. Hatch owns subsequent synchronization.
            if (!exists)
                await (0, tooling_1.runTarget)(target, runtime.executable, ["-m", "venv", `${(0, tooling_1.projectPath)(target)}/.venv`], output, token);
            if (options.actions.installPackages) {
                await run(["env", "lock", "default"]);
                await run(["dep", "sync"]);
                // Hatch skips project installation when the files-only environment already exists.
                await run([
                    "run",
                    "python",
                    "-m",
                    "pip",
                    "install",
                    "--no-deps",
                    "--editable",
                    ".",
                ]);
                await run(["run", "python", "-c", "import sys; print(sys.executable)"]);
            }
            else
                output.appendLine("Hatch files-only: empty .venv and configuration created. Locking is deferred because hatch env lock also synchronizes dependencies. Run hatch env lock default when ready to install.");
        }
    }
    await (0, pythonProviders_1.inspectInterpreter)(python, runtime.resolvedVersion, target, output, token);
}
//# sourceMappingURL=projectEnvironments.js.map