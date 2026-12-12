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
  events.select([]); // delayed transient event during initial UI construction
  events.select(picker.selectedItems); // requested selection echo unlocks input
  assert.ok(!picker.items.some((i) => i.id === "format"));
  assert.ok(
    picker.items
      .filter(
        (item) =>
          item.kind !== -1 &&
          !["template-example", "project-manager-preview"].includes(item.id),
      )
      .every((item) => item.picked === true),
  );
  assert.equal(
    picker.items.find((i) => i.id === "template-example").picked,
    false,
  );
  const button = () => {
    events.button({ item: picker.items.find((i) => i.id === "save") });
    events.select([]); // item replacement clears UI selection before restoring it
    events.select(picker.selectedItems);
  };
  button();
  assert.ok(picker.items.some((i) => i.id === "format"));
  const start = picker.items.findIndex((i) => i.id === "save-section");
  const end = picker.items.findIndex((i) => i.id === "development-section");
  assert.ok(start < picker.items.findIndex((i) => i.id === "format"));
  assert.ok(end > picker.items.findIndex((i) => i.id === "fix"));
  events.select(picker.selectedItems.filter((i) => i.id !== "git"));
  assert.equal(
    picker.enabled,
    true,
    "No UI echo must be needed after a normal checkbox change",
  );
  events.select(picker.selectedItems.filter((i) => i.id !== "fix"));
  assert.equal(picker.enabled, true);
  events.select(picker.selectedItems);
  assert.match(picker.placeholder, /1\/2/);
  button();
  button();
  assert.ok(picker.selectedItems.some((i) => i.id === "format"));
  assert.ok(!picker.selectedItems.some((i) => i.id === "fix"));
  // Simulate the asynchronous UI rebuild: VS Code derives checks from picked.
  const restored = picker.items.filter((item) => item.picked);
  assert.deepEqual(
    restored.map((item) => item.id),
    picker.selectedItems.map((item) => item.id),
  );
  events.select(restored);
  button();
  button();
  assert.ok(picker.selectedItems.some((item) => item.id === "format"));
  assert.ok(!picker.selectedItems.some((item) => item.id === "fix"));
  const taskButton = () => {
    events.button({ item: picker.items.find((item) => item.id === "tasks") });
    events.select([]);
    events.select(picker.selectedItems);
  };
  taskButton();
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
  // Keep the original assertion about accepting a selection containing format.
  events.select(picker.items.filter((item) => item.id === "format"));
  events.select(picker.selectedItems);
  events.accept();
  await pending;
  assert.match(messages[0], /format/);
  assert.ok(!messages[0].includes(", fix"));
  assert.match(messages[0], /No project was created/);
});
