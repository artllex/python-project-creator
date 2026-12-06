import {
  tryModernSelection,
  selectLegacyInterpreter,
} from "./interpreterBackends";
import type { LegacyEnvironments } from "./interpreterBackends";
import * as vscode from "vscode";
import { environmentPython } from "./tooling";
import { createProjectTarget } from "./platform";
import { parseManifest } from "./projectAdoption";
import { readText, uriExists } from "./workspaceFs";

export function registerProjectInterpreterSelection(
  context: vscode.ExtensionContext,
  output: vscode.OutputChannel,
): void {
  selectionState = context.workspaceState;
  context.subscriptions.push(
    vscode.workspace.onDidGrantWorkspaceTrust(() =>
      useProjectInterpreter(output),
    ),
  );
  if (vscode.extensions.onDidChange)
    context.subscriptions.push(
      vscode.extensions.onDidChange(() => useProjectInterpreter(output)),
    );
  void useProjectInterpreter(output);
}

let selectionState: vscode.Memento | undefined;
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
        environments?: LegacyEnvironments;
      }>("ms-python.python");
      if (!extension) continue;
      const api = await extension.activate();
      if (!api.environments) {
        output.appendLine(
          "Python environment selection API is unavailable; use Python: Select Interpreter.",
        );
        continue;
      }
      const configured = vscode.workspace
        .getConfiguration?.("python", folder.uri)
        .inspect?.<string>("defaultInterpreterPath");
      const request = {
        resource: folder.uri,
        executable,
        force,
        output,
        state: selectionState,
        explicitPath:
          configured?.workspaceFolderValue ?? configured?.workspaceValue,
      };
      if (!(await tryModernSelection(request)))
        await selectLegacyInterpreter(api.environments, request);
    } catch (error) {
      output.appendLine(`Python interpreter selection: ${String(error)}`);
    }
  }
}
