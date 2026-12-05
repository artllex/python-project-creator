import * as vscode from "vscode";
import { PythonProvider, ProjectManager, ProjectTarget } from "./models";
import { managers, managerLabel } from "./tooling";
import { isInterpreterPath } from "./pythonProviders";

export async function choosePythonProvider(
  manager: ProjectManager | undefined,
  target: ProjectTarget,
  last?: PythonProvider,
): Promise<
  | { provider: PythonProvider; manager: ProjectManager; executable?: string }
  | undefined
> {
  const items = [
    ...managers.map((id) => ({
      label: managerLabel(id),
      id: id as PythonProvider,
      description:
        id === "conda"
          ? "Used for both Python and project management; skips the next manager question"
          : id === "poetry"
            ? "Download Python (Poetry marks this feature experimental)"
            : "Download and manage Python versions",
    })),
    {
      label: "Existing Python",
      id: "existing" as PythonProvider,
      description:
        "Use an interpreter already installed in the target environment",
    },
  ];
  items.sort((a, b) => (a.id === last ? -1 : b.id === last ? 1 : 0));
  const selected = await vscode.window.showQuickPick(items, {
    title: "Python Project Creator — Step 4: Python manager",
    placeHolder: "Who installs or supplies the Python interpreter?",
    ignoreFocusOut: true,
  });
  if (!selected) return undefined;
  if (manager && (selected.id === "conda" || manager === "conda")) {
    if (selected.id !== "conda" || manager !== "conda") {
      const choice = await vscode.window.showWarningMessage(
        "Conda must manage both Python and the project environment. Use Conda for both?",
        { modal: true },
        "Use Conda for both",
      );
      if (choice !== "Use Conda for both") return undefined;
    }
    return { provider: "conda", manager: "conda" };
  }
  if (selected.id === "existing") {
    const executable = await vscode.window.showInputBox({
      title: "Existing Python interpreter",
      prompt: `Full interpreter path in ${target.kind === "windows" ? "Windows" : target.distroName}`,
      ignoreFocusOut: true,
      validateInput: (value) =>
        isInterpreterPath(value.trim(), target)
          ? undefined
          : "Enter the full path in the target environment.",
    });
    if (!executable?.trim()) return undefined;
    return { provider: "existing", manager: manager ?? "uv", executable: executable.trim() };
  }
  return { provider: selected.id, manager: manager ?? "uv" };
}
