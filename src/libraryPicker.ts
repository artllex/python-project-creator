import { indentQuickPick } from "./quickPickIndent";
import {
  customStep,
  canGoBack,
  goBack,
  bulkButtons,
  bulkAction,
} from "./wizardNavigation";
import { parseAdditionalRequirements } from "./additionalRequirements";
export interface ExtraRequirementsState {
  requirements: string[];
  sharedAcrossPresets?: boolean;
}
import * as vscode from "vscode";
import { libraryCatalog, libraryGroups, libraryById } from "./libraryCatalog";
interface Item extends vscode.QuickPickItem {
  id: string;
  groupId?: string;
  libraryId?: string;
}
export async function chooseLibraryGroups(
  presetLabel: string,
  initial: readonly string[],
  inspect?: (
    picker: vscode.QuickPick<Item>,
    toggle: (groupId: string) => void,
  ) => void,
  extras?: ExtraRequirementsState,
): Promise<string[] | undefined> {
  return customStep<{ ids: string[] | undefined; extra?: string[] }>(
    "libraries:" + presetLabel,
    async (previous) => {
      const saved = previous as
        | { ids?: string[]; extra?: string[] }
        | undefined;
      if (extras && !extras.sharedAcrossPresets && saved?.extra)
        extras.requirements = [...saved.extra];
      const ids = await chooseLibraryGroupsBody(
        presetLabel,
        saved?.ids ?? initial,
        inspect,
        extras,
      );
      return { ids, extra: extras?.requirements };
    },
  ).then((value) => {
    if (extras && !extras.sharedAcrossPresets && value.extra)
      extras.requirements = [...value.extra];
    return value.ids;
  });
}
async function chooseLibraryGroupsBody(
  presetLabel: string,
  initial: readonly string[],
  inspect?: (
    picker: vscode.QuickPick<Item>,
    toggle: (groupId: string) => void,
  ) => void,
  extras?: ExtraRequirementsState,
): Promise<string[] | undefined> {
  for (const id of initial)
    if (!libraryById.has(id)) throw new Error(`Unknown library '${id}'.`);
  const picker = vscode.window.createQuickPick<Item>();
  picker.title = "Python Project Creator — Step 3: Libraries by application";
  picker.canSelectMany = true;
  picker.ignoreFocusOut = true;
  picker.matchOnDetail = true;
  picker.keepScrollPosition = true;
  if (extras)
    picker.buttons = [
      {
        iconPath: new vscode.ThemeIcon("add"),
        tooltip: "Enter additional packages, separated by commas",
      },
      {
        iconPath: new vscode.ThemeIcon("folder-opened"),
        tooltip: "Import a requirements.txt or JSON package list",
      },
    ];
  picker.buttons = [
    ...(canGoBack() ? [vscode.QuickInputButtons.Back] : []),
    ...(picker.buttons ?? []),
    ...bulkButtons(),
  ];
  let back = false;
  let suspended = false;
  const selected = new Set(
    initial.filter((id) => !libraryById.get(id)?.capabilityId),
  );
  const expanded = new Set<string>();
  // Presentation parents do not change the logical groups used by preset memory.
  const sections = [
    {
      id: "ai",
      label: "Artificial Intelligence",
      groups: ["deep-learning", "llm-app", "generative-ai"],
    },
    {
      id: "statistical-methods",
      label: "Statistics, econometrics and optimisation",
      groups: [
        "statistics",
        "econometrics",
        "bayesian",
        "optimisation",
        "survival",
      ],
    },
    {
      id: "machine-learning",
      label: "Machine Learning",
      groups: ["ml", "ml-tools", "automl"],
    },
  ];
  const parentOf = (id: string) =>
    sections.find((section) => section.groups.includes(id));
  const membersFor = (id: string) =>
    libraryCatalog.filter(
      (lib) =>
        !lib.capabilityId &&
        (
          sections.find((section) => section.id === id)?.groups ?? [id]
        ).includes(lib.group),
    );
  let visible: Item[] = [];
  let painting = false,
    awaiting = false;
  let previous = new Set<string>();
  // Fresh row identities make both text and row-height changes reach the UI.
  const row = (_id: string, value: Item) => value;
  const paint = () => {
    const activeId = picker.activeItems?.[0]?.id;
    painting = true;
    const searching = !!picker.value?.trim();
    const detailFor = (members: ReturnType<typeof membersFor>) => {
      const checked = members.filter((lib) => selected.has(lib.id));
      return `${checked.length}/${members.length}${checked.length ? " · " + checked.map((lib) => lib.label).join(", ") : ""}`;
    };
    const groupRows = (
      group: (typeof libraryGroups)[number],
      nested = false,
    ): Item[] => {
      const members = membersFor(group.id);
      if (!members.length) return [];
      const label = nested
        ? "    " +
          ((
            {
              ml: "Models",
              "ml-tools": "Tuning and interpretation",
              automl: "AutoML",
            } as Record<string, string>
          )[group.id] ?? group.label)
        : group.label;
      return [
        ...(!nested
          ? [
              {
                id: `separator:${group.id}`,
                label: "",
                kind: vscode.QuickPickItemKind.Separator,
              },
            ]
          : []),
        row(`group:${group.id}`, {
          id: `group:${group.id}`,
          groupId: group.id,
          label,
          detail: (nested ? "\u00a0".repeat(4) : "") + detailFor(members),
          buttons: [
            {
              iconPath: new vscode.ThemeIcon(
                expanded.has(group.id) || searching
                  ? "chevron-down"
                  : "chevron-right",
              ),
              tooltip: "Expand or collapse libraries",
            },
          ],
        }),
        ...(expanded.has(group.id) || searching
          ? members.map((lib) =>
              row(lib.id, {
                id: lib.id,
                libraryId: lib.id,
                ...indentQuickPick(
                  { label: lib.label, detail: lib.detail },
                  nested ? 2 : 1,
                ),
              }),
            )
          : []),
      ];
    };
    visible = libraryGroups.flatMap((group) => {
      const section = parentOf(group.id);
      if (!section) return groupRows(group);
      if (group.id !== section.groups[0]) return [];
      return [
        {
          id: `separator:${section.id}`,
          label: "",
          kind: vscode.QuickPickItemKind.Separator,
        },
        {
          id: `group:${section.id}`,
          groupId: section.id,
          label: section.label,
          detail: detailFor(membersFor(section.id)),
          buttons: [
            {
              iconPath: new vscode.ThemeIcon(
                expanded.has(section.id) || searching
                  ? "chevron-down"
                  : "chevron-right",
              ),
              tooltip: "Expand or collapse subgroups",
            },
          ],
        },
        ...(expanded.has(section.id) || searching
          ? section.groups.flatMap((id) =>
              groupRows(libraryGroups.find((group) => group.id === id)!, true),
            )
          : []),
      ];
    });
    picker.placeholder = `${presetLabel}: ${selected.size} libraries, ${extras?.requirements.length ?? 0} additional packages. Use + to enter packages or the folder to import a file.`;
    const checked = visible.filter((item) =>
      item.libraryId
        ? selected.has(item.libraryId)
        : item.groupId
          ? membersFor(item.groupId).every((lib) => selected.has(lib.id))
          : false,
    );
    for (const item of visible) item.picked = checked.includes(item);
    previous = new Set(checked.map((item) => item.id));
    awaiting = checked.length > 0;
    picker.enabled = !awaiting;
    picker.items = visible;
    const active = visible.find((item) => item.id === activeId);
    if (active) picker.activeItems = [active];
    picker.selectedItems = checked;
    painting = false;
  };
  const toggle = (id: string) => {
    if (parentOf(id) && !expanded.has(id)) expanded.add(parentOf(id)!.id);
    if (expanded.has(id)) expanded.delete(id);
    else expanded.add(id);
    paint();
  };
  let result: string[] | undefined;
  await new Promise<void>((resolve) => {
    const subscriptions = [
      picker.onDidChangeValue(() => paint()),
      picker.onDidTriggerButton((button) => {
        if (button === vscode.QuickInputButtons?.Back) {
          back = true;
          picker.hide();
          return;
        }
        const action = bulkAction(button);
        if (action === undefined) return;
        const filter = picker.value.toLowerCase();
        for (const lib of libraryCatalog.filter((lib) => !lib.capabilityId)) {
          const group = libraryGroups.find((group) => group.id === lib.group)!;
          if (
            filter &&
            ![
              lib.label,
              lib.detail,
              group.label,
              parentOf(lib.group)?.label ?? "",
            ]
              .join(" ")
              .toLowerCase()
              .includes(filter)
          )
            continue;
          action ? selected.add(lib.id) : selected.delete(lib.id);
        }
        paint();
      }),
      ...(extras
        ? [
            picker.onDidTriggerButton(async (button) => {
              if (
                !button.tooltip?.startsWith("Enter") &&
                !button.tooltip?.startsWith("Import")
              )
                return;
              suspended = true;
              picker.hide();
              try {
                let text = extras.requirements.join(", ");
                if (button.tooltip?.startsWith("Import")) {
                  const files = await vscode.window.showOpenDialog({
                    canSelectFiles: true,
                    canSelectFolders: false,
                    canSelectMany: false,
                    filters: { "Package lists": ["txt", "in", "json"] },
                    title:
                      "Python Project Creator — Step 3: Import package list",
                  });
                  if (!files) return;
                  const info = await vscode.workspace.fs.stat(files[0]);
                  if (info.size > 262144)
                    throw new Error("Package list exceeds 256 KiB.");
                  const imported = parseAdditionalRequirements(
                    new TextDecoder("utf-8", { fatal: true })
                      .decode(await vscode.workspace.fs.readFile(files[0]))
                      .replace(/^\uFEFF/, ""),
                  );
                  text = [
                    ...new Set([...extras.requirements, ...imported]),
                  ].join(", ");
                }
                const value = await vscode.window.showInputBox({
                  title:
                    "Python Project Creator — Step 3: Additional Python packages",
                  prompt:
                    "Review names, extras and version bounds. Example: requests, rich>=13, numpy>=1.26,<3",
                  value: text,
                  ignoreFocusOut: true,
                  validateInput: (value) => {
                    try {
                      parseAdditionalRequirements(value);
                      return undefined;
                    } catch (error) {
                      return String(error);
                    }
                  },
                });
                if (value !== undefined)
                  extras.requirements = parseAdditionalRequirements(value);
              } catch (error) {
                await vscode.window.showErrorMessage(String(error));
              } finally {
                suspended = false;
                paint();
                picker.show();
              }
            }),
          ]
        : []),
      picker.onDidChangeSelection((items) => {
        if (painting) return;
        const next = new Set(items.map((item) => item.id));
        const matches =
          next.size === previous.size &&
          [...next].every((id) => previous.has(id));
        if (awaiting) {
          if (matches) {
            awaiting = false;
            picker.enabled = true;
          }
          return;
        }
        if (matches) return;
        for (const item of visible)
          if (item.libraryId)
            next.has(item.id)
              ? selected.add(item.libraryId)
              : selected.delete(item.libraryId);
        for (const item of visible)
          if (item.groupId && next.has(item.id) !== previous.has(item.id))
            for (const lib of membersFor(item.groupId))
              next.has(item.id)
                ? selected.add(lib.id)
                : selected.delete(lib.id);
        paint();
      }),
      picker.onDidTriggerItemButton(({ item }) => {
        if (item.groupId) toggle(item.groupId);
      }),
      picker.onDidAccept(() => {
        result = libraryCatalog
          .filter((lib) => selected.has(lib.id))
          .map((lib) => lib.id);
        picker.hide();
      }),
      picker.onDidHide(() => {
        if (suspended) return;
        subscriptions.forEach((s) => s.dispose());
        picker.dispose();
        resolve();
      }),
    ];
    paint();
    picker.show();
    inspect?.(picker, toggle);
  });
  if (back) goBack({ ids: [...selected], extra: extras?.requirements });
  return result;
}
