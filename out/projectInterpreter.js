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
exports.registerProjectInterpreterSelection = registerProjectInterpreterSelection;
exports.useProjectInterpreter = useProjectInterpreter;
const node_path_1 = require("node:path");
const vscode = __importStar(require("vscode"));
const tooling_1 = require("./tooling");
const platform_1 = require("./platform");
const projectAdoption_1 = require("./projectAdoption");
const workspaceFs_1 = require("./workspaceFs");
function registerProjectInterpreterSelection(context, output) {
    context.subscriptions.push(vscode.workspace.onDidGrantWorkspaceTrust(() => useProjectInterpreter(output)));
    void useProjectInterpreter(output);
}
let automaticSelection;
function useProjectInterpreter(output, force = false) {
    if (!vscode.workspace.isTrusted)
        return Promise.resolve();
    if (force)
        return automaticSelection
            ? automaticSelection.then(() => selectProjectInterpreter(output, true))
            : selectProjectInterpreter(output, true);
    if (!automaticSelection)
        automaticSelection = selectProjectInterpreter(output).finally(() => {
            automaticSelection = undefined;
        });
    return automaticSelection;
}
async function selectProjectInterpreter(output, force = false) {
    if (!vscode.workspace.isTrusted)
        return;
    for (const folder of vscode.workspace.workspaceFolders ?? []) {
        if (folder.uri.scheme !== "file")
            continue;
        const manifestUri = vscode.Uri.joinPath(folder.uri, ".python-project-creator.json");
        if (!(await (0, workspaceFs_1.uriExists)(manifestUri)))
            continue;
        try {
            const target = (0, platform_1.createProjectTarget)(folder.uri);
            if (target.kind !== "windows")
                continue;
            const manifest = (0, projectAdoption_1.parseManifest)(await (0, workspaceFs_1.readText)(manifestUri));
            const executable = (0, tooling_1.environmentPython)(target, manifest.projectManager ?? "poetry");
            if (!(await (0, workspaceFs_1.uriExists)(vscode.Uri.file(executable))))
                continue;
            const extension = vscode.extensions.getExtension("ms-python.python");
            if (!extension)
                continue;
            const api = await extension.activate();
            if (!api.environments) {
                output.appendLine("Python environment selection API is unavailable; use Python: Select Interpreter.");
                continue;
            }
            const active = api.environments.getActiveEnvironmentPath(folder.uri)?.path;
            const managedFolder = node_path_1.win32.dirname(node_path_1.win32.dirname(executable));
            const isManagedFolder = active &&
                node_path_1.win32.normalize(active).toLowerCase() ===
                    node_path_1.win32
                        .normalize(manifest.projectManager === "conda"
                        ? node_path_1.win32.dirname(executable)
                        : managedFolder)
                        .toLowerCase();
            if (!force &&
                active &&
                !isManagedFolder &&
                node_path_1.win32.normalize(active).toLowerCase() !==
                    node_path_1.win32.normalize(executable).toLowerCase() &&
                (await (0, workspaceFs_1.uriExists)(vscode.Uri.file(active))))
                continue;
            const environmentsExtension = vscode.extensions.getExtension("ms-python.vscode-python-envs");
            if (environmentsExtension) {
                const environments = await environmentsExtension.activate();
                if (environments &&
                    typeof environments.setEnvironment === "function" &&
                    typeof environments.resolveEnvironment === "function" &&
                    typeof environments.getEnvironment === "function") {
                    let environment = await environments.resolveEnvironment(vscode.Uri.file(executable));
                    if (!environment) {
                        await environments.refreshEnvironments(folder.uri);
                        environment = await environments.resolveEnvironment(vscode.Uri.file(executable));
                    }
                    if (!environment || environment.error)
                        throw new Error(environment?.error ??
                            "Python Environments could not resolve the project interpreter.");
                    const current = await environments.getEnvironment(folder.uri);
                    if (current?.envId.id !== environment.envId.id || force) {
                        await environments.setEnvironment(folder.uri, environment);
                    }
                    const selected = await environments.getEnvironment(folder.uri);
                    if (selected?.envId.id !== environment.envId.id)
                        throw new Error("Python Environments did not confirm the project environment assignment.");
                    output.appendLine(`Confirmed project environment through Python Environments: ${executable}`);
                    continue;
                }
            }
            if (api.environments.resolveEnvironment &&
                !(await api.environments.resolveEnvironment(executable))) {
                output.appendLine(`Project interpreter could not be resolved: ${executable}`);
                continue;
            }
            await api.environments.updateActiveEnvironmentPath(executable, folder.uri);
            output.appendLine(`Selected project interpreter: ${executable}`);
        }
        catch (error) {
            output.appendLine(`Python interpreter selection: ${String(error)}`);
        }
    }
}
//# sourceMappingURL=projectInterpreter.js.map