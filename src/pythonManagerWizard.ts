import { chooseExecutable } from "./executablePicker";
import * as vscode from "vscode";
import { PythonProvider, ProjectTarget } from "./models";
import { managers, managerLabel } from "./tooling";

export async function choosePythonProvider(
  target: ProjectTarget,
): Promise<{ provider: PythonProvider; executable?: string } | undefined> {
  const items = [
    {
      label: "Existing Python",
      id: "existing" as PythonProvider,
      description:
        "Use an interpreter already installed in the target environment",
    },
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
  ];
  const selected = await vscode.window.showQuickPick(items, {
    title: "Python Project Creator — Step 4: Python manager",
    placeHolder: "Who installs or supplies the Python interpreter?",
    ignoreFocusOut: true,
  });
  if (!selected) return undefined;
  if (selected.id === "existing") {
    const executable = await chooseExecutable(
      target,
      "Existing Python interpreter",
    );
    if (!executable?.trim()) return undefined;
    return {
      provider: "existing",
      executable: executable.trim(),
    };
  }
  return { provider: selected.id };
}
