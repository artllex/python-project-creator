import * as vscode from "vscode";
import { validateWorkspaceHost } from "./databricksFiles";
import { customStep, canGoBack, goBack, stageTitle } from "./wizardNavigation";
const key = "pythonProjectCreator.databricksWorkspaceHistory.v1";
export function normalizedHost(value: string): string | undefined {
  const host = value.trim();
  return host && !validateWorkspaceHost(host)
    ? new URL(host).origin
    : undefined;
}
export function workspaceHistory(context: vscode.ExtensionContext): string[] {
  const raw = context.globalState.get<unknown>(key);
  return Array.isArray(raw)
    ? [
        ...new Set(
          raw.flatMap((value) =>
            typeof value === "string" && normalizedHost(value)
              ? [normalizedHost(value)!]
              : [],
          ),
        ),
      ].slice(0, 20)
    : [];
}
export async function rememberWorkspace(
  context: vscode.ExtensionContext,
  value: string,
) {
  const host = normalizedHost(value);
  if (host)
    await context.globalState.update(
      key,
      [
        host,
        ...workspaceHistory(context).filter((item) => item !== host),
      ].slice(0, 20),
    );
}
export async function forgetWorkspace(
  context: vscode.ExtensionContext,
  value: string,
) {
  await context.globalState.update(
    key,
    workspaceHistory(context).filter((item) => item !== value),
  );
}
export async function chooseWorkspaceHost(
  context: vscode.ExtensionContext,
): Promise<string | undefined> {
  return customStep("databricks-workspace-host", async (previous) => {
    const q = vscode.window.createQuickPick<
      vscode.QuickPickItem & { host: string }
    >();
    q.title = stageTitle(11, "Databricks: Workspace URL (optional)");
    q.placeholder =
      "Enter an HTTPS workspace URL, select a recent one, or leave empty";
    q.ignoreFocusOut = true;
    q.matchOnDetail = true;
    let value = previous ?? workspaceHistory(context)[0] ?? "";
    q.value = value;
    const trash = {
      iconPath: new vscode.ThemeIcon("trash"),
      tooltip: "Delete saved workspace URLs",
    };
    q.buttons = [
      ...(canGoBack() ? [vscode.QuickInputButtons.Back] : []),
      trash,
    ];
    const paint = () => {
      q.items = workspaceHistory(context).map((host) => ({
        label: host,
        host,
      }));
    };
    paint();
    let back = false,
      result: string | undefined;
    await new Promise<void>((resolve) => {
      const subs = [
        q.onDidChangeValue((text) => {
          value = text;
        }),
        q.onDidAccept(() => {
          const host = q.selectedItems[0]?.host ?? value.trim();
          const error = validateWorkspaceHost(host);
          if (error) {
            q.title = error;
            return;
          }
          result = normalizedHost(host) ?? "";
          q.hide();
        }),
        q.onDidTriggerButton(async (button) => {
          if (button === vscode.QuickInputButtons.Back) {
            back = true;
            q.hide();
            return;
          }
          q.enabled = false;
          try {
            const item = await vscode.window.showQuickPick(
              workspaceHistory(context),
              {
                title: "Delete saved Databricks workspace URL",
                ignoreFocusOut: true,
              },
            );
            if (
              item &&
              (await vscode.window.showWarningMessage(
                `Delete saved workspace URL ${item}?`,
                { modal: true },
                "Delete",
              )) === "Delete"
            ) {
              await forgetWorkspace(context, item);
              if (value === item) {
                value = "";
                q.value = "";
              }
            }
          } finally {
            paint();
            q.enabled = true;
            q.show();
          }
        }),
        q.onDidHide(() => {
          if (!q.enabled) return;
          subs.forEach((sub) => sub.dispose());
          q.dispose();
          resolve();
        }),
      ];
      q.show();
    });
    if (back) goBack(value);
    if (result !== undefined) await rememberWorkspace(context, result);
    return result;
  });
}
