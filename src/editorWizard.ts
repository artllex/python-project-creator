import * as vscode from "vscode";
import type { EditorOptions, LastSelections, ProjectActions } from "./models";

type SetupKey =
  | keyof ProjectActions
  | "formatOnSave"
  | "fixOnSave"
  | "extensions"
  | "tasks"
  | "debug";
interface SetupItem extends vscode.QuickPickItem {
  key?: SetupKey;
}
export interface ProjectSetup {
  actions: ProjectActions;
  editor: EditorOptions;
}

export async function chooseProjectSetup(
  _last: LastSelections,
): Promise<ProjectSetup | undefined> {
  const section = (label: string): SetupItem => ({
    label,
    kind: vscode.QuickPickItemKind.Separator,
  });
  const item = (
    key: SetupKey,
    label: string,
    detail: string,
    picked = true,
  ): SetupItem => ({ key, label, detail, picked });
  const items = [
    section("Project actions"),
    item(
      "initializeGit",
      "Initialize Git repository",
      "Create local version history.",
    ),
    item(
      "installPackages",
      "Install packages now",
      "Install dependencies using the selected project manager.",
    ),
    item(
      "openInVscode",
      "Open project in a new VS Code window",
      "Open the generated folder after setup.",
    ),
    item(
      "extensions",
      "Install missing extensions",
      "Install only recommendations for selected project features; unchecked saves recommendations only.",
    ),
    section("On save"),
    item(
      "formatOnSave",
      "Format on save",
      "Format Python, documents, configuration and web files on Ctrl+S; Quarto when selected.",
    ),
    item(
      "fixOnSave",
      "Fix on save",
      "Apply Ruff fixes and organize Python imports on Ctrl+S when Ruff is selected; independent of formatting.",
    ),
    section("Development in VS Code"),
    item(
      "tasks",
      "VS Code tasks",
      "Ready-to-run tests, lint and formatting checks in Terminal > Run Task.",
    ),
    item(
      "debug",
      "Python debugging",
      "Run the current Python file with F5 and stop at breakpoints.",
    ),
  ];
  const selected = await vscode.window.showQuickPick(items, {
    title: "Python Project Creator — Step 6: Project setup",
    placeHolder: "Select project actions and optional editor features",
    canPickMany: true,
    ignoreFocusOut: true,
    matchOnDetail: true,
  });
  if (!selected) return undefined;
  const keys = new Set(selected.map((entry) => entry.key));
  return {
    actions: {
      initializeGit: keys.has("initializeGit"),
      installPackages: keys.has("installPackages"),
      openInVscode: keys.has("openInVscode"),
    },
    editor: {
      formatOnSave: keys.has("formatOnSave") ? "format" : "off",
      fixOnSave: keys.has("fixOnSave"),
      documents: true,
      web: true,
      tasks: keys.has("tasks"),
      debug: keys.has("debug"),
      typeChecking: true,
      extensions: keys.has("extensions") ? "install" : "recommend",
    },
  };
}
