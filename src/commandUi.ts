import * as vscode from "vscode";

export async function showCommandError(
  output: vscode.OutputChannel,
  prefix: string,
  error: unknown,
): Promise<void> {
  output.show(true);
  const message = error instanceof Error ? error.message : String(error);
  output.appendLine(`\nERROR: ${message}`);
  const selection = await vscode.window.showErrorMessage(
    `${prefix}: ${message}`,
    "Show output",
  );
  if (selection === "Show output") {
    output.show(true);
  }
}
