const test = require("node:test"),
  assert = require("node:assert/strict");
const { createVscodeMock, withVscode } = require("./helpers/vscode.cjs");
const mock = createVscodeMock();
mock.QuickInputButtons = { Back: { back: true } };
mock.ThemeIcon = class {
  constructor(id) {
    this.id = id;
  }
};
let shown = [];
function makeInput() {
  const events = {};
  const q = {
    items: [],
    selectedItems: [],
    activeItems: [],
    value: "",
    show() {
      shown.push(q);
    },
    hide() {
      for (const f of events.hide ?? []) f();
    },
    dispose() {
      this.disposed = true;
    },
    fire(event, value) {
      for (const f of events[event] ?? []) f(value);
    },
  };
  for (const [method, event] of Object.entries({
    onDidAccept: "accept",
    onDidHide: "hide",
    onDidTriggerButton: "button",
    onDidChangeValue: "value",
    onDidChangeSelection: "select",
    onDidTriggerItemButton: "item",
  }))
    q[method] = (f) => {
      (events[event] ??= []).push(f);
      return { dispose() {} };
    };
  return q;
}
mock.window.createQuickPick = makeInput;
mock.window.createInputBox = makeInput;
const { nav, errors, processes, libraries, setup, presets, repository } =
  withVscode(mock, () => ({
    nav: require("../out/wizardNavigation"),
    errors: require("../out/commandUi"),
    processes: require("../out/processRunner"),
    libraries: require("../out/libraryPicker"),
    setup: require("../out/projectSetupPreview"),
    presets: require("../out/presetPicker"),
    repository: require("../out/templateRepository"),
  }));
const tick = () => new Promise((r) => setImmediate(r));
test("back button restores earlier choices and reopens following stages; filtered bulk preserves other rows", async () => {
  shown = [];
  let completed = 0;
  const result = nav.withNavigation(async () => {
    const first = await nav.quickPick(
      [
        { label: "A", id: "a" },
        { label: "B", id: "b" },
      ],
      { title: "first" },
    );
    if (!first) return;
    const second = await nav.quickPick(
      [
        { label: "Alpha", id: "alpha" },
        { label: "Beta", id: "beta" },
        { label: "separator", kind: -1 },
      ],
      { title: "second", canPickMany: true },
    );
    if (!second) return;
    completed++;
    return [first.id, second.map((i) => i.id)];
  });
  await tick();
  let q = shown.at(-1);
  assert.ok(!q.buttons.includes(mock.QuickInputButtons.Back));
  q.selectedItems = [q.items[0]];
  q.fire("accept");
  await tick();
  q = shown.at(-1);
  q.selectedItems = [q.items[1]];
  q.fire("button", mock.QuickInputButtons.Back);
  await tick();
  q = shown.at(-1);
  assert.equal(q.activeItems[0].id, "a");
  q.selectedItems = [q.items[1]];
  q.fire("accept");
  await tick();
  q = shown.at(-1);
  assert.equal(q.items.find((i) => i.id === "beta").picked, true);
  assert.deepEqual(
    q.selectedItems.map((item) => item.id),
    ["beta"],
  );
  q.selectedItems = [q.items[1]];
  q.value = "Alpha";
  q.fire(
    "button",
    q.buttons.find((b) => b.tooltip?.startsWith("Select all")),
  );
  assert.deepEqual(q.selectedItems.map((i) => i.id).sort(), ["alpha", "beta"]);
  q.fire(
    "button",
    q.buttons.find((b) => b.tooltip?.startsWith("Deselect all")),
  );
  assert.deepEqual(
    q.selectedItems.map((i) => i.id),
    ["beta"],
  );
  q.fire("accept");
  assert.deepEqual(await result, ["b", ["beta"]]);
  assert.equal(completed, 1);
});
test("input draft survives back and cancellation ends navigation", async () => {
  shown = [];
  const pending = nav.withNavigation(async () => {
    const p = await nav.quickPick([{ label: "A" }], { title: "start" });
    if (!p) return;
    return nav.inputBox({
      title: "name",
      value: "default",
      validateInput: (value) => (value ? "" : "Required"),
    });
  });
  await tick();
  let q = shown.at(-1);
  q.selectedItems = [q.items[0]];
  q.fire("accept");
  await tick();
  q = shown.at(-1);
  q.value = "draft";
  q.fire("button", mock.QuickInputButtons.Back);
  await tick();
  q = shown.at(-1);
  q.selectedItems = [q.items[0]];
  q.fire("accept");
  await tick();
  q = shown.at(-1);
  assert.equal(q.value, "draft");
  q.hide();
  assert.equal(await pending, undefined);
});
test("grouped library bulk changes hidden members and preserves custom packages across back", async () => {
  shown = [];
  let extra;
  const pending = nav.withNavigation(async () => {
    await nav.quickPick([{ label: "Minimal" }], { title: "preset" });
    extra = { requirements: ["requests"] };
    return libraries.chooseLibraryGroups(
      "Minimal",
      ["polars"],
      undefined,
      extra,
    );
  });
  await tick();
  let q = shown.at(-1);
  q.selectedItems = [q.items[0]];
  q.fire("accept");
  await tick();
  q = shown.at(-1);
  q.fire("select", q.selectedItems);
  q.fire(
    "button",
    q.buttons.find((b) => b.tooltip?.startsWith("Select all")),
  );
  q.fire("select", q.selectedItems);
  assert.ok(q.items.find((i) => i.groupId === "ml").picked);
  q.value = "Polars";
  q.fire(
    "button",
    q.buttons.find((b) => b.tooltip?.startsWith("Deselect all")),
  );
  q.fire("select", q.selectedItems);
  extra.requirements.push("httpx");
  q.fire("button", mock.QuickInputButtons.Back);
  await tick();
  q = shown.at(-1);
  q.selectedItems = [q.items[0]];
  q.fire("accept");
  await tick();
  q = shown.at(-1);
  q.fire("select", q.selectedItems);
  assert.deepEqual(extra.requirements, ["requests", "httpx"]);
  q.fire("accept");
  const ids = await pending;
  assert.ok(ids.includes("torch"));
  assert.ok(!ids.includes("polars"));
});
test("download timeout notification identifies package and actionable cause without copying secret output", () => {
  const err = new processes.ProcessExecutionError(
    "Command failed with exit code 1: uv",
    {
      stdout: "https://user:secret@example.com",
      stderr:
        "Failed to download `ruff==0.17.7`\nFailed to download distribution due to network timeout. UV_HTTP_TIMEOUT (current value: 30s).",
      exitCode: 1,
    },
  );
  const message = errors.describeCommandError(err);
  assert.match(message, /timed out \(ruff\)/);
  assert.match(message, /UV_HTTP_TIMEOUT/);
  assert.doesNotMatch(message, /secret|example.com/);
  assert.match(
    errors.describeCommandError(
      new processes.ProcessExecutionError("exit", {
        stdout: "",
        stderr: "No solution found",
        exitCode: 1,
      }),
    ),
    /requirements conflict/,
  );
  assert.equal(errors.describeCommandError(new Error("ordinary")), "ordinary");
});

test("setup bulk clears hidden tasks and save options, and filtered save selection restores both leaves", async () => {
  shown = [];
  const pending = setup.pickProjectSetup();
  await tick();
  const q = shown.at(-1);
  q.fire("select", q.selectedItems);
  q.fire(
    "button",
    q.buttons.find((b) => b.tooltip?.startsWith("Deselect all")),
  );
  q.fire("select", q.selectedItems);
  assert.equal(q.selectedItems.length, 0);
  q.value = "On save";
  q.fire(
    "button",
    q.buttons.find((b) => b.tooltip?.startsWith("Select all")),
  );
  q.fire("select", q.selectedItems);
  q.fire("accept");
  assert.deepEqual([...(await pending)].sort(), ["fix", "format"]);
});

test("search exposes collapsed library rows without changing collapse preference or other selections", async () => {
  shown = [];
  const pending = libraries.chooseLibraryGroups("Minimal", ["numpy", "pandas"]);
  await tick();
  const q = shown.at(-1);
  q.fire("select", q.selectedItems);
  assert.ok(!q.items.some((i) => i.libraryId));
  q.value = "numpy";
  q.fire("value", q.value);
  q.fire("select", q.selectedItems);
  assert.ok(q.items.some((i) => i.libraryId === "numpy"));
  q.fire(
    "button",
    q.buttons.find((b) => b.tooltip?.startsWith("Deselect all")),
  );
  q.fire("select", q.selectedItems);
  q.value = "";
  q.fire("value", q.value);
  q.fire("select", q.selectedItems);
  assert.ok(!q.items.some((i) => i.libraryId));
  q.fire("accept");
  assert.deepEqual(await pending, ["pandas"]);
});
test("project setup carries the numbered Step 8 title", async () => {
  shown = [];
  const pending = setup.pickProjectSetup();
  await tick();
  const q = shown.at(-1);
  assert.match(q.title, /Step 8: Project setup/);
  q.hide();
  assert.equal(await pending, undefined);
});

test("leaf edits republish fresh summary rows immediately and keep counter detail on empty groups", async () => {
  shown = [];
  let expand;
  const pending = libraries.chooseLibraryGroups(
    "Custom",
    [],
    (_p, t) => (expand = t),
  );
  await tick();
  const q = shown.at(-1);
  assert.equal(
    q.items.find((i) => i.groupId === "generative-ai").detail,
    "0/6",
  );
  expand("generative-ai");
  q.fire("select", q.selectedItems);
  const previousItems = q.items;
  const leaf = q.items.find((i) => i.libraryId === "transformers");
  q.activeItems = [leaf];
  q.selectedItems = [leaf];
  q.fire("select", q.selectedItems);
  assert.notEqual(
    q.items,
    previousItems,
    "New items must be sent to VS Code, not just mutated in memory",
  );
  q.fire("select", q.selectedItems);
  let group = q.items.find((i) => i.groupId === "generative-ai");
  assert.equal(group.detail, "1/6 · Transformers");
  assert.equal(group.description, undefined);
  assert.equal(q.activeItems[0].id, "transformers");
  assert.equal(q.keepScrollPosition, true);
  q.selectedItems = [];
  q.fire("select", q.selectedItems);
  q.fire("select", q.selectedItems);
  group = q.items.find((i) => i.groupId === "generative-ai");
  assert.equal(group.detail, "0/6");
  assert.equal(group.description, undefined);
  q.fire("accept");
  assert.deepEqual(await pending, []);
});

test("Data Analysis and statistics are direct choices without buttons or intermediate lists", async () => {
  const { Uri } = require("./helpers/vscode.cjs"),
    path = require("node:path");
  const templates = await repository.loadTemplates(
    Uri.file(path.resolve(__dirname, "..")),
  );
  for (const family of ["data-science", "econometrics"]) {
    shown = [];
    const pending = presets.pickPreset(templates, family, false, {
      state: {
        lastFamily: family,
        variants: { "data-science": "polars", econometrics: "statistics" },
      },
    });
    await tick();
    const q = shown.at(-1),
      row = q.items.find((i) => i.id === family);
    assert.equal(row.buttons.length, 0);
    assert.equal(row.description, undefined);
    q.selectedItems = [row];
    q.fire("accept");
    const selected = await pending;
    assert.equal(shown.length, 1);
    assert.equal(selected.presetVariantId, undefined);
    assert.ok(selected.runtimeDependencies.includes("pandas"));
    if (family === "econometrics")
      assert.ok(selected.runtimeDependencies.includes("statsmodels"));
  }
});
test("ML models use multiple selection, only Libraries/Capabilities details, and persist the subset", async () => {
  const { Uri } = require("./helpers/vscode.cjs"),
    path = require("node:path");
  const templates = await repository.loadTemplates(
    Uri.file(path.resolve(__dirname, "..")),
  );
  const { readPresetPreferences } = require("../out/presetPreferences");
  const storage = new Map();
  const context = {
    globalState: {
      get: (k, f) => storage.get(k) ?? f,
      update: async (k, v) => storage.set(k, JSON.parse(JSON.stringify(v))),
    },
  };
  shown = [];
  let pending = presets.pickPreset(
    templates,
    "machine-learning",
    false,
    readPresetPreferences(context),
  );
  await tick();
  let q = shown.at(-1);
  q.selectedItems = [q.items.find((i) => i.id === "machine-learning")];
  q.fire("accept");
  await tick();
  q = shown.at(-1);
  assert.equal(q.canSelectMany, true);
  assert.equal(q.items.length, 4);
  for (const row of q.items) {
    assert.match(row.detail, /^Libraries: .*\. Capabilities: /);
    assert.equal(row.description, undefined);
  }
  q.selectedItems = q.items.filter((i) =>
    ["scikit-learn", "xgboost"].includes(i.id),
  );
  q.fire("accept");
  const selected = await pending;
  assert.equal(selected.presetVariantId, "models:scikit-learn,xgboost");
  assert.ok(selected.runtimeDependencies.includes("xgboost"));
  assert.ok(!selected.runtimeDependencies.includes("catboost"));
  pending = presets.pickPreset(
    templates,
    "machine-learning",
    false,
    readPresetPreferences(context),
  );
  await tick();
  q = shown.at(-1);
  q.selectedItems = [q.items.find((i) => i.id === "machine-learning")];
  q.fire("accept");
  await tick();
  q = shown.at(-1);
  assert.deepEqual(
    q.selectedItems.map((i) => i.id),
    ["scikit-learn", "xgboost"],
  );
  q.hide();
  assert.equal(await pending, undefined);
});
test("Back from an intermediate variant returns to the preset list without saving or creating a project", async () => {
  const { Uri } = require("./helpers/vscode.cjs"),
    path = require("node:path");
  const templates = await repository.loadTemplates(
    Uri.file(path.resolve(__dirname, "..")),
  );
  let writes = 0;
  shown = [];
  const pending = presets.pickPreset(templates, undefined, false, {
    state: { lastFamily: "automl", variants: {} },
    save: async () => {
      writes++;
    },
  });
  await tick();
  let q = shown.at(-1);
  q.selectedItems = [q.items.find((i) => i.family === "automl")];
  q.fire("accept");
  await tick();
  q = shown.at(-1);
  assert.match(q.title, /Step 2.1/);
  q.fire("button", mock.QuickInputButtons.Back);
  await tick();
  q = shown.at(-1);
  assert.match(q.title, /Step 2: Project preset/);
  assert.ok(!q.items.some((i) => i.variant));
  assert.equal(q.activeItems[0].family, "automl");
  assert.equal(writes, 0);
  q.hide();
  assert.equal(await pending, undefined);
  assert.equal(writes, 0);
});
test("Back through capabilities-compatible library flow keeps extra requirements", async () => {
  const { Uri } = require("./helpers/vscode.cjs"),
    path = require("node:path");
  const templates = await repository.loadTemplates(
    Uri.file(path.resolve(__dirname, "..")),
  );
  const selection = withVscode(mock, () => require("../out/templateSelection"));
  shown = [];
  const pending = nav.withNavigation(() =>
    selection.chooseTemplateWithLibraries(templates, "data-science"),
  );
  await tick();
  let q = shown.at(-1);
  q.selectedItems = [q.items.find((i) => i.id === "data-science")];
  q.fire("accept");
  await tick();
  q = shown.at(-1);
  q.fire("select", q.selectedItems);
  mock.window.showInputBox = async () => "rich, requests";
  q.fire(
    "button",
    q.buttons.find((b) => b.tooltip?.startsWith("Enter")),
  );
  await tick();
  q.fire("select", q.selectedItems);
  q.fire("button", mock.QuickInputButtons.Back);
  await tick();
  q = shown.at(-1);
  q.selectedItems = [q.items.find((i) => i.id === "data-science")];
  q.fire("accept");
  await tick();
  q = shown.at(-1);
  q.fire("select", q.selectedItems);
  q.fire("accept");
  const selected = await pending;
  assert.deepEqual(selected.additionalRequirements, ["rich", "requests"]);
});
