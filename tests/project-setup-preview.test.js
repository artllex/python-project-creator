const test = require("node:test");
const assert = require("node:assert/strict");
const { withVscode } = require("./helpers/vscode.cjs");
test("expandable preview preserves hidden selections and leaves project creation untouched", async () => {
  const events = {},
    messages = [];
  const picker = {
    items: [],
    selectedItems: [],
    onDidChangeSelection: listen("select"),
    onDidTriggerButton: listen("toolbar"),
    onDidTriggerItemButton: listen("button"),
    onDidAccept: listen("accept"),
    onDidHide: listen("hide"),
    show() {},
    hide() {
      events.hide();
    },
    dispose() {},
  };
  function listen(name) {
    return (fn) => {
      events[name] = fn;
      return { dispose() {} };
    };
  }
  const mock = {
    QuickPickItemKind: { Separator: -1 },
    ThemeIcon: class {
      constructor(id) {
        this.id = id;
      }
    },
    window: {
      createQuickPick: () => picker,
      showInformationMessage: async (s) => messages.push(s),
    },
  };
  const { previewProjectSetup } = withVscode(mock, () =>
    require("../out/projectSetupPreview"),
  );
  const pending = previewProjectSetup();
  events.select([]);
  events.select(picker.selectedItems);
  assert.ok(!picker.items.some((i) => i.id === "packages"));
  for (const id of ["installation", "editor"]) {
    events.button({ item: picker.items.find((i) => i.id === id) });
    events.select(picker.selectedItems);
  }
  assert.ok(!picker.items.some((i) => i.id === "format"));
  assert.ok(
    picker.items
      .filter(
        (item) =>
          item.kind !== -1 &&
          !["template-example", "project-manager-preview", "editor"].includes(
            item.id,
          ),
      )
      .every((item) => item.picked === true),
  );
  assert.equal(
    picker.items.find((i) => i.id === "template-example").picked,
    false,
  );
  assert.ok(
    !picker.items.some((item) =>
      [
        "format",
        "fix",
        "save",
        "vcs",
        "svn-preview",
        "project-manager-preview",
      ].includes(item.id),
    ),
  );
  events.select(picker.selectedItems.filter((i) => i.id !== "git"));
  assert.equal(picker.enabled, true);
  const taskButton = () => {
    events.button({ item: picker.items.find((item) => item.id === "tasks") });
    events.select([]);
    events.select(picker.selectedItems);
  };
  taskButton();
  assert.match(
    picker.items.find((i) => i.id === "tasks").detail.trimStart(),
    /^10\/10 /,
  );
  const taskRows = picker.items.filter((item) => item.id.startsWith("task:"));
  assert.equal(taskRows.length, 10);
  assert.ok(taskRows.every((item) => item.detail.length > 10));
  events.select(
    picker.selectedItems.filter((item) => item.id !== "task:tests"),
  );
  assert.equal(picker.enabled, true);
  events.select(picker.selectedItems);
  taskButton();
  taskButton();
  assert.ok(!picker.selectedItems.some((item) => item.id === "task:tests"));
  assert.match(
    picker.items.find((i) => i.id === "tasks").detail.trimStart(),
    /^9\/10 /,
  );
  assert.ok(picker.selectedItems.some((item) => item.id === "task:lint"));
  events.select(picker.selectedItems.filter((item) => item.id !== "task:sync"));
  events.select(picker.selectedItems);
  assert.ok(
    !picker.selectedItems.some(
      (item) => item.id === "task:install-dependencies",
    ),
  );
  // Empty item replacement may emit no echo; it must not lock either expandable group.
  events.select([]);
  events.select(picker.selectedItems);
  taskButton();
  assert.equal(picker.enabled, true);
  taskButton();
  assert.equal(picker.enabled, true);
  // Accept a task selection without the removed setup options.
  events.select(picker.items.filter((item) => item.id === "task:lint"));
  events.select(picker.selectedItems);
  events.accept();
  await pending;
  assert.match(messages[0], /task:lint/);
  assert.ok(!messages[0].includes(", fix"));
  assert.match(messages[0], /No project was created/);
});
