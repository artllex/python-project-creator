import { openDialog } from "./wizardNavigation";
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
  const picker = vscode.window.createQuickPick<
    vscode.QuickPickItem & { path?: string; action?: string }
  >();
  picker.title = title;
  picker.placeholder =
    target.kind === "windows"
      ? "Type or paste the full executable path, then press Enter"
      : "Type or paste the Linux executable path, then press Enter";
  picker.ignoreFocusOut = true;
  picker.items = [
    ...(target.kind === "windows"
      ? [
          {
            label: "Browse…",
            description: "Select the executable file",
            action: "browse",
            alwaysShow: true,
          },
        ]
      : []),
    ...known.map((path) => ({
      label: path,
      description: "Detected installation",
      path,
      action: "known",
    })),
  ];
  const selected = await new Promise<
    { path?: string; action?: string } | undefined
  >((resolve) => {
    let done = false;
    const finish = (value: { path?: string; action?: string } | undefined) => {
      if (done) return;
      done = true;
      resolve(value);
      picker.dispose();
    };
    picker.onDidHide(() => finish(undefined));
    picker.onDidAccept(() => {
      const value = picker.value.trim().replace(/^"(.*)"$/, "$1");
      if (value) {
        const valid =
          target.kind === "windows"
            ? win32.isAbsolute(value)
            : posix.isAbsolute(value);
        if (!valid) {
          picker.title = title + " — enter a full path";
          return;
        }
        finish({ path: value });
        return;
      }
      const item = picker.selectedItems[0];
      if (item) finish(item);
    });
    picker.show();
  });
  if (!selected) return undefined;
  if (selected.action !== "browse") return selected.path;
  const files = await openDialog({
    title,
    canSelectFiles: true,
    canSelectFolders: false,
    canSelectMany: false,
    openLabel: "Select executable",
    filters: { Executables: ["exe"] },
  });
  return files?.[0]?.fsPath;
}
