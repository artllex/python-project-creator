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
  presetOnly?: boolean;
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
  const result = await customStep<Set<string> | undefined>(
    "project-setup",
    (previous) =>
      pickProjectSetupBody(
        inspect,
        preview,
        previous ?? (Array.isArray(saved) ? new Set(saved) : undefined),
        nameOptions,
      ),
  );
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
    ? "Python Project Creator — Step 10: Save preset"
    : "Python Project Creator — Step 10: Project setup";
  picker.placeholder =
    "Select project actions and editor features. Use arrows to expand groups.";
  picker.canSelectMany = true;
  if (nameOptions)
    picker.value =
      [...(initial ?? [])].find((id) => id.startsWith("name:"))?.slice(5) ??
      nameOptions.suggestedName;
  picker.ignoreFocusOut = true;
  picker.matchOnDescription = true;
  const ids = [
    "git",
    "svn-preview",
    "project-manager-preview",
    "packages",
    "open",
    "extensions",
    "format",
    "fix",
    ...editorTaskCatalog.map((task) => `task:${task.id}`),
    "debug",
    "template-example",
  ];
  const selected = new Set(
    initial ??
      ids.filter(
        (id) =>
          ![
            "template-example",
            "project-manager-preview",
            "svn-preview",
          ].includes(id),
      ),
  );
  let back = false;
  picker.buttons = [
    ...(canGoBack() ? [vscode.QuickInputButtons.Back] : []),
    ...bulkButtons(),
  ];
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
    const count = Number(selected.has("format")) + Number(selected.has("fix"));
    visible = [
      separator("project-section", "Project actions"),
      Object.assign(
        row(
          "vcs",
          "Version control",
          "Expand to choose Git or the SVN mockup.",
        ),
        {
          buttons: [
            {
              iconPath: new vscode.ThemeIcon(
                vcsExpanded ? "chevron-down" : "chevron-right",
              ),
              tooltip: "Expand/collapse version control",
            },
          ],
        },
      ),
      ...(vcsExpanded
        ? [
            row("git", "    Git", "Initialize a local Git repository."),
            row(
              "svn-preview",
              "    SVN (preview)",
              "Mockup only; no SVN repository is created or connected.",
            ),
          ]
        : []),
      row(
        "project-manager-preview",
        "Project Manager (preview)",
        "Mockup only: reserve an option to register the project in Project Manager. No registration is performed.",
      ),
      row(
        "packages",
        "Install packages now",
        "Install the project dependencies using the chosen manager.",
      ),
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
      separator("save-section", "On save"),
      Object.assign(row("save", "On save"), {
        description: "Format / Fix",
        detail:
          "Checkbox toggles both options. Arrow expands or collapses the choices.",
        buttons: [
          {
            iconPath: new vscode.ThemeIcon(
              expanded ? "chevron-down" : "chevron-right",
            ),
            tooltip: expanded ? "Collapse save options" : "Expand save options",
          },
        ],
      }),
      ...(expanded
        ? [
            row(
              "format",
              "    Format on save",
              "Format supported files on Ctrl+S. Python requires Ruff; Quarto requires its capability.",
            ),
            row(
              "fix",
              "    Fix on save",
              "Apply Ruff fixes and organize Python imports on Ctrl+S; independent of formatting.",
            ),
          ]
        : []),
      separator("development-section", "Development in VS Code"),
      Object.assign(row("tasks", "VS Code tasks"), {
        description: "Choose project tasks",
        detail:
          "Checkbox selects/clears all tasks. Arrow opens individual choices; only tasks compatible with later module choices are generated.",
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
    picker.placeholder = `${count}/2 save options enabled. Use the arrow to expand. ${preview ? "Preview only." : "Select project actions and save behaviour."}`;
    if (nameOptions) {
      picker.placeholder = nameOptions.presetOnly
        ? "Preset name; OK saves the preset only and returns to the preset list"
        : "Enter project name; choose project actions below";
      for (const item of visible) item.alwaysShow = true;
    }
    const checked = visible.filter((item) =>
      item.id === "vcs"
        ? selected.has("git") || selected.has("svn-preview")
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
          for (const item of visible) {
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
            ["save", "tasks", "vcs"].includes(item.id)
          )
            continue;
          next.has(item.id) ? selected.add(item.id) : selected.delete(item.id);
        }
        if (next.has("vcs") !== previous.has("vcs")) {
          if (next.has("vcs")) selected.add("git");
          else {
            selected.delete("git");
            selected.delete("svn-preview");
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
        if (item.id === "vcs") vcsExpanded = !vcsExpanded;
        else if (item.id === "save") expanded = !expanded;
        else if (item.id === "tasks") tasksExpanded = !tasksExpanded;
        else return;
        paint();
      }),
      picker.onDidAccept(() => {
        if (nameOptions) {
          const error = nameOptions.validate(picker.value.trim());
          if (error) {
            picker.title = `Project setup — ${error}`;
            return;
          }
          picker.title = nameOptions?.presetOnly
            ? "Python Project Creator — Step 10: Save preset"
            : "Python Project Creator — Step 10: Project setup";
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
