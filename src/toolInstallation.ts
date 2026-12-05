import * as vscode from "vscode";
export type ToolInstallationMode = "uv" | "direct";
export function toolInstallationMode(): ToolInstallationMode {
  return vscode.workspace
    .getConfiguration("pythonProjectCreator")
    .get<string>("toolInstallationMode", "uv") === "direct"
    ? "direct"
    : "uv";
}
export async function configureToolInstallation(): Promise<void> {
  const current = toolInstallationMode();
  const selected = await vscode.window.showQuickPick(
    [
      {
        label: "With uv",
        id: "uv" as const,
        description: current === "uv" ? "Current" : undefined,
        detail: "Install Poetry, PDM and Hatch as isolated uv tools.",
      },
      {
        label: "Direct installation",
        id: "direct" as const,
        description: current === "direct" ? "Current" : undefined,
        detail:
          "Hatch standalone; Poetry/PDM in dedicated environments using Python and pip. No uv bootstrap.",
      },
    ],
    {
      title: "Python Project Creator — Tool installation mode",
      placeHolder: "How should missing manager tools be installed?",
      ignoreFocusOut: true,
    },
  );
  if (!selected) return;
  await vscode.workspace
    .getConfiguration("pythonProjectCreator")
    .update(
      "toolInstallationMode",
      selected.id,
      vscode.ConfigurationTarget.Global,
    );
}
