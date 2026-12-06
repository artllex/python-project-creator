import type { PythonEnvironmentApi } from "@vscode/python-environments";
import * as vscode from "vscode";
import { uriExists } from "./workspaceFs";
import {
  isManualInterpreterSetting,
  isProjectInterpreterPath,
} from "./interpreterPolicy";

export interface LegacyEnvironments {
  resolveEnvironment?(path: string): Promise<unknown>;
  getActiveEnvironmentPath(resource: vscode.Uri): { path: string } | undefined;
  updateActiveEnvironmentPath(
    path: string,
    resource: vscode.Uri,
  ): Promise<void>;
}
interface SelectionRequest {
  resource: vscode.Uri;
  executable: string;
  force: boolean;
  output: vscode.OutputChannel;
  state?: vscode.Memento;
  explicitPath?: string;
}

export async function tryModernSelection(
  request: SelectionRequest,
): Promise<boolean> {
  const extension = vscode.extensions.getExtension<PythonEnvironmentApi>(
    "ms-python.vscode-python-envs",
  );
  if (!extension) return false;
  const api = await extension.activate();
  if (
    !api ||
    typeof api.setEnvironment !== "function" ||
    typeof api.resolveEnvironment !== "function" ||
    typeof api.getEnvironment !== "function"
  )
    return false;
  const { resource, executable, force, output, state, explicitPath } = request;
  let environment = await api.resolveEnvironment(vscode.Uri.file(executable));
  if (!environment) {
    await api.refreshEnvironments(resource);
    environment = await api.resolveEnvironment(vscode.Uri.file(executable));
  }
  if (!environment || environment.error)
    throw new Error(
      environment?.error ??
        "Python Environments could not resolve the project interpreter.",
    );
  const current = await api.getEnvironment(resource);
  const key = "pythonProjectCreator.environment." + resource.toString();
  const previous = state?.get<string>(key);
  if (
    !force &&
    (isManualInterpreterSetting(explicitPath, executable, resource.fsPath) ||
      (previous &&
        current &&
        current.envId.id !== previous &&
        current.envId.id !== environment.envId.id))
  )
    return true;
  if (current?.envId.id !== environment.envId.id || force)
    await api.setEnvironment(resource, environment);
  const selected = await api.getEnvironment(resource);
  if (selected?.envId.id !== environment.envId.id)
    throw new Error(
      "Python Environments did not confirm the project environment assignment.",
    );
  await state?.update(key, environment.envId.id);
  output.appendLine(
    `Confirmed project environment through Python Environments: ${executable}`,
  );
  return true;
}

const legacyAssignments = new Map<string, string>();
export async function selectLegacyInterpreter(
  api: LegacyEnvironments,
  request: SelectionRequest,
): Promise<void> {
  const { resource, executable, force, output, state, explicitPath } = request;
  const active = api.getActiveEnvironmentPath(resource)?.path;
  const key = "pythonProjectCreator.legacyEnvironment." + resource.toString();
  const previous = state?.get<string>(key) ?? legacyAssignments.get(key);
  if (
    !force &&
    isManualInterpreterSetting(explicitPath, executable, resource.fsPath)
  )
    return;
  if (
    !force &&
    previous &&
    active &&
    !isProjectInterpreterPath(active, executable, resource.fsPath) &&
    (await uriExists(vscode.Uri.file(active)))
  )
    return;
  if (api.resolveEnvironment && !(await api.resolveEnvironment(executable))) {
    output.appendLine(
      `Project interpreter could not be resolved: ${executable}`,
    );
    return;
  }
  await api.updateActiveEnvironmentPath(executable, resource);
  legacyAssignments.set(key, executable);
  await state?.update(key, executable);
  output.appendLine(`Selected project interpreter: ${executable}`);
}
