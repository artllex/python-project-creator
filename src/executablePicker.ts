import * as vscode from "vscode";
import { homedir } from "node:os";
import { win32, posix, join } from "node:path";
import { existsSync } from "node:fs";
import { ProjectTarget } from "./models";

export function condaCandidates(): string[] {
  const home = homedir(),
    local = process.env.LOCALAPPDATA ?? join(home, "AppData", "Local");
  const configured = vscode.workspace
    .getConfiguration("python")
    .get<string>("condaPath");
  return [
    ...new Set(
      [
        process.env.CONDA_EXE,
        configured,
        ...[home, join(local, "Programs"), local, "C:/ProgramData"].flatMap(
          (root) =>
            ["miniforge3", "miniconda3", "anaconda3"].map((name) =>
              join(root, name, "Scripts", "conda.exe"),
            ),
        ),
        join(
          __dirname,
          "..",
          ".runtime-tests",
          "miniforge",
          "Scripts",
          "conda.exe",
        ),
      ].filter((value): value is string => Boolean(value)),
    ),
  ].filter((path) => existsSync(path));
}
export async function chooseExecutable(
  target: ProjectTarget,
  title: string,
  known: readonly string[] = [],
): Promise<string | undefined> {
  const selected = await vscode.window.showQuickPick(
    [
      ...known.map((path) => ({
        label: path,
        description: "Detected installation",
        path,
        action: "known",
      })),
      ...(target.kind === "windows"
        ? [
            {
              label: "Browse…",
              description: "Select the executable file",
              action: "browse",
              path: "",
            },
          ]
        : []),
      {
        label: "Enter full path…",
        description:
          target.kind === "wsl"
            ? `Linux path in ${target.distroName}`
            : "Type or paste a path",
        action: "type",
        path: "",
      },
    ],
    {
      title,
      ignoreFocusOut: true,
      placeHolder: "Choose an installation or locate its executable",
    },
  );
  if (!selected) return undefined;
  if (selected.action === "known") return selected.path;
  if (selected.action === "browse") {
    const files = await vscode.window.showOpenDialog({
      title,
      canSelectFiles: true,
      canSelectFolders: false,
      canSelectMany: false,
      openLabel: "Select executable",
      filters: { Executables: ["exe"] },
    });
    return files?.[0]?.fsPath;
  }
  return (
    await vscode.window.showInputBox({
      title,
      prompt: "Full executable path in the target environment",
      ignoreFocusOut: true,
      validateInput: (value) =>
        (
          target.kind === "windows"
            ? win32.isAbsolute(value.trim())
            : posix.isAbsolute(value.trim())
        )
          ? undefined
          : "Enter the full path in the target environment.",
    })
  )?.trim();
}
