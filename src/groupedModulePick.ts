import { indentQuickPick } from "./quickPickIndent";
import * as vscode from "vscode";
import { canGoBack, bulkButtons, bulkAction } from "./wizardNavigation";
export function groupedModulePick(
  list: any[],
  options: any,
  previous: any,
  requestBack: (value: unknown) => void,
  token?: vscode.CancellationToken,
): Promise<any> {
  const q = vscode.window.createQuickPick<any>();
  Object.assign(q, {
    title: options.title,
    placeholder: options.placeHolder,
    canSelectMany: true,
    ignoreFocusOut: true,
    matchOnDetail: true,
  });
  const groups = new Map<string, any[]>();
  let group = "Tools";
  for (const item of list) {
    if (item.kind === vscode.QuickPickItemKind.Separator) {
      group = item.label;
      continue;
    }
    const id = item.module?.id;
    const name = options.title.includes("Step 5:")
      ? ["format", "fix"].includes(id)
        ? "On save"
        : ["ruff", "pytest", "mypy"].includes(id)
          ? "Code quality and tests"
          : ["pre-commit", "github-actions"].includes(id)
            ? "Automation and CI"
            : "Package distribution"
      : group === "AI providers"
        ? "APIs and communication / AI providers"
        : group === "APIs and communication"
          ? "APIs and communication / " +
            (id === "http-client"
              ? "HTTP clients"
              : id === "rest-api"
                ? "API services"
                : "Email")
          : group;
    groups.set(name, [...(groups.get(name) ?? []), item]);
  }
  const apiChildren = [...groups.keys()].filter((name) =>
    name.startsWith("APIs and communication / "),
  );
  if (apiChildren.length) {
    const entries = [...groups.entries()];
    groups.clear();
    let added = false;
    for (const [name, members] of entries) {
      if (apiChildren.includes(name) && !added) {
        groups.set(
          "APIs and communication",
          apiChildren.flatMap(
            (child) => entries.find(([key]) => key === child)![1],
          ),
        );
        added = true;
      }
      groups.set(name, members);
    }
  }
  const leaves = [
    ...new Map(
      [...groups.values()].flat().map((i) => [i.module.id, i]),
    ).values(),
  ];
  const chosen = new Set<string>(
    previous === undefined
      ? leaves.filter((i) => i.picked).map((i) => i.module.id)
      : previous.map((i: any) => i.module.id),
  );
  const expanded = new Set<string>();
  let painting = false,
    awaiting = false;
  let expected = new Set<string>();
  const key = (i: any) => (i.groupKey ? "group:" + i.groupKey : i.module.id);
  const render = () => {
    if (options.title.includes("Step 5:") && options.gitDisabled)
      chosen.delete("github-actions");
    painting = true;
    const rows: any[] = [];
    for (const [name, members] of groups) {
      const nested = name.includes(" / ");
      if (nested && !expanded.has("APIs and communication") && !q.value)
        continue;
      if (!nested)
        rows.push({ label: "", kind: vscode.QuickPickItemKind.Separator });
      const selected = members.filter((i) => chosen.has(i.module.id));
      rows.push(
        indentQuickPick(
          {
            label: name.split(" / ").at(-1)!,
            groupKey: name,
            detail:
              `${selected.length}/${members.length}` +
              (selected.length
                ? " · " + selected.map((i) => i.label).join(", ")
                : ""),
            picked: selected.length === members.length,
            buttons: [
              {
                iconPath: new vscode.ThemeIcon(
                  expanded.has(name) ? "chevron-down" : "chevron-right",
                ),
                tooltip: "Expand/collapse group",
              },
            ],
          },
          nested ? 1 : 0,
        ),
      );
      if ((expanded.has(name) || q.value) && name !== "APIs and communication")
        rows.push(
          ...members.map((i) =>
            indentQuickPick(
              {
                ...i,
                picked: chosen.has(i.module.id),
              },
              nested ? 2 : 1,
            ),
          ),
        );
    }
    expected = new Set(rows.filter((i) => i.picked).map(key));
    awaiting = expected.size > 0;
    q.enabled = !awaiting;
    q.items = rows;
    q.selectedItems = rows.filter((i) => i.picked);
    painting = false;
  };
  q.buttons = [
    ...(canGoBack() ? [vscode.QuickInputButtons.Back] : []),
    ...bulkButtons(),
  ];
  return new Promise((resolve, reject) => {
    let result: any,
      back = false;
    const subs = [
      q.onDidChangeSelection((items) => {
        if (painting) return;
        const next = new Set(items.map(key));
        if (awaiting) {
          if (
            next.size === expected.size &&
            [...next].every((i) => expected.has(i))
          ) {
            awaiting = false;
            q.enabled = true;
          }
          return;
        }
        for (const item of q.items) {
          if (item.kind === vscode.QuickPickItemKind.Separator) continue;
          if (next.has(key(item)) === expected.has(key(item))) continue;
          const members = item.groupKey ? groups.get(item.groupKey)! : [item];
          for (const member of members)
            next.has(key(item))
              ? chosen.add(member.module.id)
              : chosen.delete(member.module.id);
        }
        render();
      }),
      q.onDidTriggerItemButton(({ item }) => {
        expanded.has(item.groupKey)
          ? expanded.delete(item.groupKey)
          : expanded.add(item.groupKey);
        render();
      }),
      q.onDidChangeValue(() => render()),
      q.onDidAccept(() => {
        result = leaves.filter((i) => chosen.has(i.module.id));
        q.hide();
      }),
      q.onDidTriggerButton((button) => {
        if (button === vscode.QuickInputButtons.Back) {
          back = true;
          result = leaves.filter((i) => chosen.has(i.module.id));
          q.hide();
          return;
        }
        const action = bulkAction(button);
        if (action === undefined) return;
        for (const [name, members] of groups)
          for (const item of members)
            if (
              !q.value ||
              [name, item.label, item.detail]
                .join(" ")
                .toLowerCase()
                .includes(q.value.toLowerCase())
            )
              action
                ? chosen.add(item.module.id)
                : chosen.delete(item.module.id);
        render();
      }),
      q.onDidHide(() => {
        subs.forEach((s) => s.dispose());
        q.dispose();
        if (back) {
          try {
            requestBack(result);
          } catch (e) {
            reject(e);
          }
        } else resolve(result);
      }),
    ];
    if (token) subs.push(token.onCancellationRequested(() => q.hide()));
    render();
    q.show();
  });
}
