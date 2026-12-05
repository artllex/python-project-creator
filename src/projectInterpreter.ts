import * as vscode from "vscode";
import { environmentPython } from "./tooling";
import { createProjectTarget } from "./platform";
import { parseManifest } from "./projectAdoption";
import { readText, uriExists } from "./workspaceFs";

export async function useProjectInterpreter(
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
      if (!force && active && (await uriExists(vscode.Uri.file(active))))
        continue;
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
