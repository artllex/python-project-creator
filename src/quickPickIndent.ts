import type { QuickPickItem } from "vscode";
// Native QuickPick trims ordinary leading spaces from detail lines.
// Derive both indents from depth and strip prior padding on every repaint.
export function indentQuickPick<T extends QuickPickItem>(
  item: T,
  depth: number,
): T {
  const width = depth * 4;
  return {
    ...item,
    label: " ".repeat(width) + item.label.trimStart(),
    ...(item.detail !== undefined
      ? { detail: "\u00a0".repeat(width) + item.detail.trimStart() }
      : {}),
  };
}
