import type { PythonEnvironmentApi } from "@vscode/python-environments";
import { win32 } from "node:path";
import * as vscode from "vscode";
import { environmentPython } from "./tooling";
import { createProjectTarget } from "./platform";
import { parseManifest } from "./projectAdoption";
import { readText, uriExists } from "./workspaceFs";

export function registerProjectInterpreterSelection(
  context: vscode.ExtensionContext,
  output: vscode.OutputChannel,
): void {
  context.subscriptions.push(
    vscode.workspace.onDidGrantWorkspaceTrust(() =>
      useProjectInterpreter(output),
    ),
  );
  void useProjectInterpreter(output);
}

let automaticSelection: Promise<void> | undefined;

export function useProjectInterpreter(
  output: vscode.OutputChannel,
  force = false,
): Promise<void> {
  if (!vscode.workspace.isTrusted) return Promise.resolve();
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

async function selectProjectInterpreter(
  output: vscode.OutputChannel,
  force = false,
): Promise<void> {
  if (!vscode.workspace.isTrusted) return;
  for (const folder of vscode.workspace.workspaceFolders ?? []) {
    if (folder.uri.scheme !== "file") continue;
    const manifestUri = vscode.Uri.joinPath(
      folder.uri,
      ".python-project-creator.json",
    );
    if (!(await uriExists(manifestUri))) continue;
    try {
      const target = createProjectTarget(folder.uri);
      if (target.kind !== "windows") continue;
      const manifest = parseManifest(await readText(manifestUri));
      const executable = environmentPython(
        target,
        manifest.projectManager ?? "poetry",
      );
      if (!(await uriExists(vscode.Uri.file(executable)))) continue;
      const extension = vscode.extensions.getExtension<{
        environments?: {
          resolveEnvironment?(path: string): Promise<unknown>;
          getActiveEnvironmentPath(
            resource: vscode.Uri,
          ): { path: string } | undefined;
          updateActiveEnvironmentPath(
            path: string,
            resource: vscode.Uri,
          ): Promise<void>;
        };
      }>("ms-python.python");
      if (!extension) continue;
      const api = await extension.activate();
      if (!api.environments) {
        output.appendLine(
          "Python environment selection API is unavailable; use Python: Select Interpreter.",
        );
        continue;
      }
      const active = api.environments.getActiveEnvironmentPath(
        folder.uri,
      )?.path;
      const managedFolder = win32.dirname(win32.dirname(executable));
      const isManagedFolder =
        active &&
        win32.normalize(active).toLowerCase() ===
          win32
            .normalize(
              manifest.projectManager === "conda"
                ? win32.dirname(executable)
                : managedFolder,
            )
            .toLowerCase();
      if (
        !force &&
        active &&
        !isManagedFolder &&
        win32.normalize(active).toLowerCase() !==
          win32.normalize(executable).toLowerCase() &&
        (await uriExists(vscode.Uri.file(active)))
      )
        continue;
      const environmentsExtension =
        vscode.extensions.getExtension<PythonEnvironmentApi>(
          "ms-python.vscode-python-envs",
        );
      if (environmentsExtension) {
        const environments = await environmentsExtension.activate();
        if (
          environments &&
          typeof environments.setEnvironment === "function" &&
          typeof environments.resolveEnvironment === "function" &&
          typeof environments.getEnvironment === "function"
        ) {
          let environment = await environments.resolveEnvironment(
            vscode.Uri.file(executable),
          );
          if (!environment) {
            await environments.refreshEnvironments(folder.uri);
            environment = await environments.resolveEnvironment(
              vscode.Uri.file(executable),
            );
          }
          if (!environment || environment.error)
            throw new Error(
              environment?.error ??
                "Python Environments could not resolve the project interpreter.",
            );
          const current = await environments.getEnvironment(folder.uri);
          if (current?.envId.id !== environment.envId.id || force) {
            await environments.setEnvironment(folder.uri, environment);
          }
          const selected = await environments.getEnvironment(folder.uri);
          if (selected?.envId.id !== environment.envId.id)
            throw new Error(
              "Python Environments did not confirm the project environment assignment.",
            );
          output.appendLine(
            `Confirmed project environment through Python Environments: ${executable}`,
          );
          continue;
        }
      }
      if (
        api.environments.resolveEnvironment &&
        !(await api.environments.resolveEnvironment(executable))
      ) {
        output.appendLine(
          `Project interpreter could not be resolved: ${executable}`,
        );
        continue;
      }
      await api.environments.updateActiveEnvironmentPath(
        executable,
        folder.uri,
      );
      output.appendLine(`Selected project interpreter: ${executable}`);
    } catch (error) {
      output.appendLine(`Python interpreter selection: ${String(error)}`);
    }
  }
}
