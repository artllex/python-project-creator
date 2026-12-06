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
exports.tryModernSelection = tryModernSelection;
exports.selectLegacyInterpreter = selectLegacyInterpreter;
const vscode = __importStar(require("vscode"));
const workspaceFs_1 = require("./workspaceFs");
const interpreterPolicy_1 = require("./interpreterPolicy");
async function tryModernSelection(request) {
    const extension = vscode.extensions.getExtension("ms-python.vscode-python-envs");
    if (!extension)
        return false;
    const api = await extension.activate();
    if (!api ||
        typeof api.setEnvironment !== "function" ||
        typeof api.resolveEnvironment !== "function" ||
        typeof api.getEnvironment !== "function")
        return false;
    const { resource, executable, force, output, state, explicitPath } = request;
    let environment = await api.resolveEnvironment(vscode.Uri.file(executable));
    if (!environment) {
        await api.refreshEnvironments(resource);
        environment = await api.resolveEnvironment(vscode.Uri.file(executable));
    }
    if (!environment || environment.error)
        throw new Error(environment?.error ??
            "Python Environments could not resolve the project interpreter.");
    const current = await api.getEnvironment(resource);
    const key = "pythonProjectCreator.environment." + resource.toString();
    const previous = state?.get(key);
    if (!force &&
        ((0, interpreterPolicy_1.isManualInterpreterSetting)(explicitPath, executable, resource.fsPath) ||
            (previous &&
                current &&
                current.envId.id !== previous &&
                current.envId.id !== environment.envId.id)))
        return true;
    if (current?.envId.id !== environment.envId.id || force)
        await api.setEnvironment(resource, environment);
    const selected = await api.getEnvironment(resource);
    if (selected?.envId.id !== environment.envId.id)
        throw new Error("Python Environments did not confirm the project environment assignment.");
    await state?.update(key, environment.envId.id);
    output.appendLine(`Confirmed project environment through Python Environments: ${executable}`);
    return true;
}
const legacyAssignments = new Map();
async function selectLegacyInterpreter(api, request) {
    const { resource, executable, force, output, state, explicitPath } = request;
    const active = api.getActiveEnvironmentPath(resource)?.path;
    const key = "pythonProjectCreator.legacyEnvironment." + resource.toString();
    const previous = state?.get(key) ?? legacyAssignments.get(key);
    if (!force &&
        (0, interpreterPolicy_1.isManualInterpreterSetting)(explicitPath, executable, resource.fsPath))
        return;
    if (!force &&
        previous &&
        active &&
        !(0, interpreterPolicy_1.isProjectInterpreterPath)(active, executable, resource.fsPath) &&
        (await (0, workspaceFs_1.uriExists)(vscode.Uri.file(active))))
        return;
    if (api.resolveEnvironment && !(await api.resolveEnvironment(executable))) {
        output.appendLine(`Project interpreter could not be resolved: ${executable}`);
        return;
    }
    await api.updateActiveEnvironmentPath(executable, resource);
    legacyAssignments.set(key, executable);
    await state?.update(key, executable);
    output.appendLine(`Selected project interpreter: ${executable}`);
}
//# sourceMappingURL=interpreterBackends.js.map