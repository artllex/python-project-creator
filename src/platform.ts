import * as vscode from "vscode";

import { ProjectTarget } from "./models";

const WSL_UNC_PATTERN = /^\\\\(?:wsl\.localhost|wsl\$)\\([^\\]+)(\\.*)?$/i;

export function createProjectTarget(
  projectUri: vscode.Uri,
): ProjectTarget {
  if (projectUri.scheme !== "file") {
    throw new Error(
      `Unsupported project location scheme: ${projectUri.scheme}. ` +
        "Select a Windows folder or a WSL folder through \\wsl.localhost.",
    );
  }

  const match = WSL_UNC_PATTERN.exec(projectUri.fsPath);
  if (!match) {
    return {
      kind: "windows",
      projectUri,
      projectPath: projectUri.fsPath,
    };
  }

  const distroName = match[1];
  const windowsTail = match[2] ?? "";
  const linuxPath = windowsTail.replaceAll("\\", "/") || "/";

  return {
    kind: "wsl",
    projectUri,
    uncPath: projectUri.fsPath,
    distroName,
    linuxPath,
  };
}

export function toVscodeWorkspaceUri(target: ProjectTarget): vscode.Uri {
  if (target.kind === "windows") {
    return target.projectUri;
  }

  return vscode.Uri.from({
    scheme: "vscode-remote",
    authority: `wsl+${target.distroName}`,
    path: target.linuxPath,
  });
}
