import { indentQuickPick } from "./quickPickIndent";
import type { ModuleId, ProjectModuleDefinition } from "./models";
import {
  customStep,
  readChoice,
  saveChoice,
  canGoBack,
  goBack,
  bulkButtons,
  bulkAction,
} from "./wizardNavigation";
import { editorTaskCatalog } from "./editorTaskCatalog";
import * as vscode from "vscode";

interface Item extends vscode.QuickPickItem {
  id: string;
}
export interface SetupNameOptions {
  remoteOnly?: boolean;
  development?: readonly ProjectModuleDefinition[];
  developmentDefaults?: readonly ModuleId[];
  presetOnly?: boolean;
  step?: number;
  suggestedName: string;
  validate: (value: string) => string | undefined | null;
}

// Shared picker: the preview wrapper and the real wizard use the same selection lifecycle.
export async function pickProjectSetup(
  inspect?: (
    picker: vscode.QuickPick<Item>,
    toggle: (group?: "save" | "tasks") => void,
  ) => void,
  preview = false,
  nameOptions?: SetupNameOptions,
): Promise<Set<string> | undefined> {
  const saved = readChoice("setup");
  const devMemory =
    readChoice("development-tools") ??
    readChoice("Python Project Creator — Step 5: Development tooling — Tools");
  const devInitial = Array.isArray(devMemory)
    ? devMemory
    : (nameOptions?.developmentDefaults ?? ["ruff", "pytest", "pre-commit"]);
  const saveMemory = readChoice("on-save");
  const saveInitial = Array.isArray(saveMemory)
    ? saveMemory
    : Array.isArray(saved)
      ? saved.filter((id) => ["format", "fix"].includes(id))
      : ["format", "fix"];
  const base = Array.isArray(saved) ? new Set(saved) : undefined;
  if (base && nameOptions?.development) {
    devInitial.forEach((id) => base.add("dev:" + id));
    saveInitial.forEach((id) => base.add(id));
  }
  const result = await customStep<Set<string> | undefined>(
    "project-setup",
    (previous) =>
      pickProjectSetupBody(inspect, preview, previous ?? base, nameOptions),
  );
  if (result && nameOptions?.development) {
    await saveChoice(
      "development-tools",
      [...result]
        .filter((id) => id.startsWith("dev:"))
        .map((id) => id.slice(4)),
    );
    await saveChoice(
      "on-save",
      [...result].filter((id) => ["format", "fix"].includes(id)),
    );
  }
  if (result)
    await saveChoice(
      "setup",
      [...result].filter((id) => !id.startsWith("name:")),
    );
  return result;
}

async function pickProjectSetupBody(
  inspect?: (
    picker: vscode.QuickPick<Item>,
    toggle: (group?: "save" | "tasks") => void,
  ) => void,
  preview = false,
  initial?: Set<string>,
  nameOptions?: SetupNameOptions,
): Promise<Set<string> | undefined> {
  const picker = vscode.window.createQuickPick<Item>();
  picker.title = nameOptions?.presetOnly
    ? `Python Project Creator — Step ${nameOptions?.step ?? 10}: Save preset`
    : `Python Project Creator — Step ${nameOptions?.step ?? 10}: Development and project setup`;
  picker.placeholder =
    "Select project actions and editor features. Use arrows to expand groups.";
  picker.canSelectMany = true;
  if ("sortByLabel" in picker) Reflect.set(picker, "sortByLabel", false);
  if (nameOptions)
    picker.value =
      [...(initial ?? [])].find((id) => id.startsWith("name:"))?.slice(5) ??
      nameOptions.suggestedName;
  picker.ignoreFocusOut = true;
  picker.matchOnDescription = true;
  const ids = [
    ...(nameOptions?.development?.map((module) => "dev:" + module.id) ?? []),
    ...(nameOptions?.development ? ["format", "fix"] : []),
    "git",
    "packages",
    "open",
    "extensions",
    ...editorTaskCatalog.map((task) => `task:${task.id}`),
    "debug",
    "template-example",
  ];
  const selected = new Set(
    initial ?? ids.filter((id) => !["template-example"].includes(id)),
  );
  if (!initial && nameOptions?.development) {
    for (const id of ids.filter((id) => id.startsWith("dev:")))
      selected.delete(id);
    devDefaults().forEach((id) => selected.add("dev:" + id));
    const save = readChoice("on-save");
    for (const id of ["format", "fix"])
      if (Array.isArray(save) && !save.includes(id)) selected.delete(id);
  }
  function devDefaults(): readonly string[] {
    const remembered =
      readChoice("development-tools") ??
      readChoice(
        "Python Project Creator — Step 5: Development tooling — Tools",
      );
    return Array.isArray(remembered)
      ? remembered
      : (nameOptions?.developmentDefaults ?? ["ruff", "pytest", "pre-commit"]);
  }
  let back = false;
  picker.buttons = [
    ...(canGoBack() ? [vscode.QuickInputButtons.Back] : []),
    ...bulkButtons(),
  ];
  const tools = nameOptions?.development ?? [];
  const setupGroups: Record<string, string[]> = {
    ...(nameOptions?.development
      ? {
          quality: [
            ...tools
              .filter((m) =>
                [
                  "ruff",
                  "pytest",
                  "mypy",
                  "pydantic",
                  "pydantic-settings",
                ].includes(m.id),
              )
              .map((m) => "dev:" + m.id),
            "format",
            "fix",
          ],
          automation: tools
            .filter((m) => ["pre-commit", "github-actions"].includes(m.id))
            .map((m) => "dev:" + m.id),
          distribution: tools
            .filter((m) => ["package-build", "package-publish"].includes(m.id))
            .map((m) => "dev:" + m.id),
        }
      : {}),
    installation: [
      ...(nameOptions?.remoteOnly ? [] : ["packages"]),
      "open",
      "extensions",
    ],
    editor: [
      "template-example",
      ...(!nameOptions?.remoteOnly
        ? [
            "tasks",
            ...editorTaskCatalog.map((task) => `task:${task.id}`),
            "debug",
          ]
        : []),
    ],
  };
  const openGroups = new Set<string>();
  let vcsExpanded = false;
  let expanded = false;
  let tasksExpanded = false;
  const taskMembers = editorTaskCatalog.map((task) => `task:${task.id}`);
  let painting = false;
  let awaitingSelection = false;
  let visible: Item[] = [];
  let previous = new Set<string>();
  const rows = new Map<string, Item>();
  const row = (id: string, label: string, detail?: string): Item => {
    if (!rows.has(id)) rows.set(id, { id, label, detail });
    return rows.get(id)!;
  };
  const separator = (id: string, label: string): Item =>
    Object.assign(row(id, label), { kind: vscode.QuickPickItemKind.Separator });
  const paint = (replaceItems = true): void => {
    painting = true;
    if (nameOptions?.remoteOnly) {
      for (const id of [
        "packages",
        "tasks",
        "debug",
        ...editorTaskCatalog.map((task) => `task:${task.id}`),
      ])
        selected.delete(id);
    }
    if (!selected.has("git")) selected.delete("dev:github-actions");
    const count = Number(selected.has("format")) + Number(selected.has("fix"));
    visible = [
      separator("project-section", "Project actions"),
      row("git", "Git", "Initialize a local Git repository."),
      ...(!nameOptions?.remoteOnly
        ? [
            row(
              "packages",
              "Install packages now",
              "Install the project dependencies using the chosen manager.",
            ),
          ]
        : []),
      row(
        "open",
        "Open project in a new VS Code window",
        "Open the generated project after setup completes.",
      ),
      row(
        "extensions",
        "Install missing extensions",
        "Install missing recommendations for chosen features; unchecked writes recommendations only.",
      ),
      row(
        "template-example",
        "Generate a short template example",
        "Create one small Python file for the selected libraries. Unchecked by default; never runs code or downloads data.",
      ),
      separator("development-section", "Development in VS Code"),
      Object.assign(row("tasks", "VS Code tasks"), {
        description: "Choose project tasks",
        detail: `${taskMembers.filter((id) => selected.has(id)).length}/${taskMembers.length} Select or clear tasks. Expand for individual choices; only compatible tasks are generated.`,
        buttons: [
          {
            iconPath: new vscode.ThemeIcon(
              tasksExpanded ? "chevron-down" : "chevron-right",
            ),
            tooltip: tasksExpanded
              ? "Collapse task choices"
              : "Expand task choices",
          },
        ],
      }),
      ...(tasksExpanded
        ? editorTaskCatalog.map((task) =>
            row(`task:${task.id}`, `    ${task.label}`, task.detail),
          )
        : []),
      separator("debug-section", "Debugging"),
      row(
        "debug",
        "Python debugging",
        "Create launch.json: use F5 and breakpoints to debug the current Python file with the selected interpreter.",
      ),
    ];
    if (nameOptions?.development)
      visible.push(
        ...tools.map((module) =>
          row(
            "dev:" + module.id,
            "    " + module.label,
            "\u00a0".repeat(4) + module.description,
          ),
        ),
        row(
          "format",
          "    Format on save",
          "    Format supported files on Ctrl+S. Python requires Ruff.",
        ),
        row(
          "fix",
          "    Fix on save",
          "    Apply Ruff fixes and organize imports on Ctrl+S when Ruff is selected.",
        ),
      );
    for (const item of visible) {
      if (
        !Object.values(setupGroups).some((members) => members.includes(item.id))
      )
        continue;
      Object.assign(
        item,
        indentQuickPick(item, item.id.startsWith("task:") ? 2 : 1),
      );
    }
    const base = visible;
    visible = base.filter(
      (item) =>
        item.kind !== vscode.QuickPickItemKind.Separator &&
        !Object.values(setupGroups).flat().includes(item.id),
    );
    const gitRows = visible;
    visible = [separator("vcs-section", "Git"), ...gitRows];
    for (const [id, members] of Object.entries(setupGroups)) {
      const label = (
        {
          quality: "Code quality and tests",
          automation: "Automation and CI",
          distribution: "Package distribution",
          onSave: "On save",
          installation: "Installation and opening",
          editor: "Editor and project features",
        } as Record<string, string>
      )[id];
      visible.push(separator(id + "-section", label));
      visible.push(
        Object.assign(
          row(id, label, "Select group options or expand individual choices."),
          {
            detail: `${members.filter((member) => !["save", "tasks"].includes(member) && selected.has(member)).length}/${members.filter((member) => !["save", "tasks"].includes(member)).length} Select group options or expand individual choices.`,
            buttons: [
              {
                iconPath: new vscode.ThemeIcon(
                  openGroups.has(id) ? "chevron-down" : "chevron-right",
                ),
                tooltip: "Expand/collapse group",
              },
            ],
          },
        ),
      );
      if (openGroups.has(id))
        visible.push(...base.filter((item) => members.includes(item.id)));
    }
    picker.placeholder =
      "Select project actions; expand groups to choose individual options.";
    if (nameOptions) {
      picker.placeholder = nameOptions.presetOnly
        ? "Preset name; OK saves the preset only and returns to the preset list"
        : "Enter project name; choose project actions below";
      for (const item of visible) item.alwaysShow = true;
    }
    const checked = visible.filter((item) =>
      item.id in setupGroups
        ? setupGroups[item.id as keyof typeof setupGroups]
            .filter((id) => !["save", "tasks"].includes(id))
            .every((id) => selected.has(id))
        : item.id === "vcs"
          ? selected.has("git") ||
            selected.has("svn-preview") ||
            selected.has("project-manager-preview")
          : item.id === "save"
            ? count === 2
            : item.id === "tasks"
              ? taskMembers.every((id) => selected.has(id))
              : selected.has(item.id),
    );
    // QuickPick rebuilds its UI selection from picked when items are replaced.
    // selectedItems alone does not survive that asynchronous UI refresh.
    for (const item of visible) item.picked = checked.includes(item);
    previous = new Set(checked.map((item) => item.id));
    // Only item replacement emits transient selections. Ordinary checkbox changes
    // can produce no echo when selectedItems already matches the UI. Never lock those.
    awaitingSelection = replaceItems && checked.length > 0;
    picker.enabled = !awaitingSelection;
    if (replaceItems) picker.items = visible;
    picker.selectedItems = checked;
    painting = false;
  };
  let result: Set<string> | undefined;
  await new Promise<void>((resolve) => {
    const subscriptions = [
      picker.onDidTriggerButton((button) => {
        if (button === vscode.QuickInputButtons?.Back) {
          back = true;
          picker.hide();
          return;
        }
        const action = bulkAction(button);
        if (action === undefined) return;
        const before = new Set(selected);
        const filter = nameOptions ? "" : picker.value.toLowerCase();
        if (!filter) {
          for (const id of ids) action ? selected.add(id) : selected.delete(id);
        } else
          for (const item of rows.values()) {
            if (
              item.kind === vscode.QuickPickItemKind.Separator ||
              ![item.label, item.detail]
                .join(" ")
                .toLowerCase()
                .includes(filter)
            )
              continue;
            const members =
              item.id === "save"
                ? ["format", "fix"]
                : item.id === "tasks"
                  ? taskMembers
                  : [item.id];
            for (const id of members)
              action ? selected.add(id) : selected.delete(id);
          }
        const aggregate = "task:install-dependencies",
          prerequisites = ["task:sync", "task:install-project"];
        if (selected.has(aggregate)) {
          if (
            before.has(aggregate) &&
            prerequisites.some((id) => before.has(id) && !selected.has(id))
          )
            selected.delete(aggregate);
          else prerequisites.forEach((id) => selected.add(id));
        }
        paint();
      }),
      picker.onDidChangeSelection((items) => {
        if (painting) return;
        const next = new Set(items.map((item) => item.id));
        const matches =
          next.size === previous.size &&
          [...next].every((id) => previous.has(id));
        if (awaitingSelection) {
          // Item replacement emits intermediate selections through the async UI bridge.
          // Do not interpret them as user edits; wait for our requested selection echo.
          if (matches) {
            awaitingSelection = false;
            picker.enabled = true;
          }
          return;
        }
        if (matches) return;
        const saveChanged = next.has("save") !== previous.has("save");
        const tasksChanged = next.has("tasks") !== previous.has("tasks");
        const before = new Set(selected);
        for (const item of visible) {
          if (
            item.kind === vscode.QuickPickItemKind.Separator ||
            ["save", "tasks", "vcs", ...Object.keys(setupGroups)].includes(
              item.id,
            )
          )
            continue;
          next.has(item.id) ? selected.add(item.id) : selected.delete(item.id);
        }
        for (const [group, members] of Object.entries(setupGroups))
          if (next.has(group) !== previous.has(group))
            for (const id of members.filter(
              (id) => !["save", "tasks"].includes(id),
            ))
              next.has(group) ? selected.add(id) : selected.delete(id);
        if (next.has("vcs") !== previous.has("vcs")) {
          if (next.has("vcs")) selected.add("git");
          else {
            selected.delete("git");
            selected.delete("svn-preview");
            selected.delete("project-manager-preview");
          }
        }
        if (saveChanged)
          for (const id of ["format", "fix"])
            next.has("save") ? selected.add(id) : selected.delete(id);
        if (tasksChanged)
          for (const id of taskMembers)
            next.has("tasks") ? selected.add(id) : selected.delete(id);
        // Aggregated installation needs both leaf tasks. Removing either leaf removes the aggregate.
        const aggregate = "task:install-dependencies";
        const prerequisites = ["task:sync", "task:install-project"];
        if (selected.has(aggregate)) {
          if (
            before.has(aggregate) &&
            prerequisites.some((id) => before.has(id) && !selected.has(id))
          )
            selected.delete(aggregate);
          else prerequisites.forEach((id) => selected.add(id));
        }
        paint(false);
      }),
      picker.onDidTriggerItemButton(({ item }) => {
        if (item.id in setupGroups) {
          openGroups.has(item.id)
            ? openGroups.delete(item.id)
            : openGroups.add(item.id);
        } else if (item.id === "vcs") vcsExpanded = !vcsExpanded;
        else if (item.id === "save") expanded = !expanded;
        else if (item.id === "tasks") tasksExpanded = !tasksExpanded;
        else return;
        paint();
      }),
      picker.onDidAccept(() => {
        if (nameOptions) {
          const error = nameOptions.validate(picker.value.trim());
          if (error) {
            picker.title = `Development and project setup — ${error}`;
            return;
          }
          picker.title = nameOptions?.presetOnly
            ? `Python Project Creator — Step ${nameOptions?.step ?? 10}: Save preset`
            : `Python Project Creator — Step ${nameOptions?.step ?? 10}: Development and project setup`;
        }
        result = new Set(ids.filter((id) => selected.has(id)));
        if (nameOptions) result.add(`name:${picker.value.trim()}`);
        const summary =
          ids.filter((id) => selected.has(id)).join(", ") || "none";
        picker.hide();
        if (preview)
          void vscode.window.showInformationMessage(
            `Preview selection: ${summary}. No project was created.`,
          );
      }),
      picker.onDidHide(() => {
        subscriptions.forEach((item) => item.dispose());
        picker.dispose();
        resolve();
      }),
    ];
    paint();
    picker.show();
    inspect?.(picker, (group = "save") => {
      openGroups.add("editor");
      if (group === "tasks") tasksExpanded = !tasksExpanded;
      else expanded = !expanded;
      paint();
    });
  });
  if (back) {
    if (nameOptions) selected.add(`name:${picker.value}`);
    goBack(new Set(selected));
  }
  return result;
}

export async function previewProjectSetup(
  inspect?: (
    picker: vscode.QuickPick<Item>,
    toggle: (group?: "save" | "tasks") => void,
  ) => void,
): Promise<void> {
  await pickProjectSetup(inspect, true);
}
