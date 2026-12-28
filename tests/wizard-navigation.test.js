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
  assert.ok(q.items.find((i) => i.groupId === "machine-learning").picked);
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
  assert.match(message, /project files are preserved/);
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
  assert.deepEqual([...(await pending)].sort(), []);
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
test("project setup carries the numbered Step 9 title", async () => {
  shown = [];
  const pending = setup.pickProjectSetup();
  await tick();
  const q = shown.at(-1);
  assert.match(q.title, /Step 10: Development and project setup/);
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
  assert.ok(!q.items.some((i) => i.groupId === "generative-ai"));
  expand("ai");
  q.fire("select", q.selectedItems);
  assert.equal(
    q.items.find((i) => i.groupId === "generative-ai").detail.trim(),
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
  assert.equal(group.detail.trim(), "1/6 · Transformers");
  assert.equal(group.description, undefined);
  assert.equal(q.activeItems[0].id, "transformers");
  assert.equal(q.keepScrollPosition, true);
  q.selectedItems = [];
  q.fire("select", q.selectedItems);
  q.fire("select", q.selectedItems);
  group = q.items.find((i) => i.groupId === "generative-ai");
  assert.equal(group.detail.trim(), "0/6");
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
test("ML accepts directly without Step 2.1 and preserves recorded model preferences", async () => {
  const templates = await repository.loadTemplates(
    mock.Uri.file(require("node:path").resolve(__dirname, "..")),
  );
  shown = [];
  const flow = presets.pickPreset(templates, "machine-learning", false, {
    state: { variants: { "machine-learning": "models:scikit-learn,xgboost" } },
  });
  await tick();
  const q = shown.at(-1);
  q.selectedItems = [
    q.items.find((item) => item.family === "machine-learning"),
  ];
  q.fire("accept");
  const result = await flow;
  assert.equal(shown.length, 1);
  assert.equal(result.presetVariantId, "models:scikit-learn,xgboost");
  assert.ok(result.runtimeDependencies.includes("xgboost"));
  assert.ok(!result.runtimeDependencies.includes("catboost"));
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

test("combined setup validates the name and keeps actions visible", async () => {
  shown = [];
  const pending = setup.pickProjectSetup(undefined, false, {
    suggestedName: "my-project",
    validate: (value) => (value ? undefined : "Name required"),
  });
  await tick();
  const q = shown.at(-1);
  assert.equal(q.value, "my-project");
  assert.ok(q.items.every((item) => item.alwaysShow));
  q.fire("select", q.selectedItems);
  q.value = "";
  q.fire("accept");
  assert.match(q.title, /Name required/);
  q.value = "renamed-project";
  q.fire("accept");
  assert.ok((await pending).has("name:renamed-project"));
});

test("preset-scoped choices survive fresh wizard sessions and reject unrelated input fields", async () => {
  const title = "Python Project Creator — Step 9: Project manager";
  let memory = {};
  async function run(value) {
    shown = [];
    const pending = nav.withNavigation(async () => {
      nav.setChoiceMemory("ml", memory, async (saved) => {
        memory = saved;
      });
      return nav.quickPick(
        [
          { label: "uv", id: "uv" },
          { label: "Poetry", id: "poetry" },
        ],
        { title },
      );
    });
    await tick();
    const q = shown.at(-1);
    if (!value) {
      assert.equal(q.activeItems[0].id, "poetry");
      q.hide();
    } else {
      q.selectedItems = [q.items.find((item) => item.id === value)];
      q.fire("accept");
    }
    return pending;
  }
  await run("poetry");
  assert.deepEqual(memory[title], ["poetry"]);
  await run();
  await nav.withNavigation(async () => {
    nav.setChoiceMemory("ds", {}, async () => {});
    assert.equal(nav.readChoice(title), undefined);
    await nav.saveChoice("api-key", "secret");
    assert.equal(nav.readChoice("api-key"), undefined);
  });
});
test("preset list supports creating a named user preset and reopening it after restart", async () => {
  const templates = await repository.loadTemplates(
    mock.Uri.file(require("node:path").resolve(__dirname, "..")),
  );
  const { PresetStore } = require("../out/presetStore");
  const data = new Map(),
    ctx = {
      globalState: {
        get: (key, fallback) => data.get(key) ?? fallback,
        update: async (key, value) => data.set(key, structuredClone(value)),
      },
    };
  const store = new PresetStore(ctx);
  shown = [];
  const pending = presets.pickPreset(templates, undefined, false, {
    state: { variants: {} },
    storage: store,
  });
  await tick();
  let q = shown.at(-1);
  q.fire(
    "button",
    q.buttons.find((button) => button.tooltip === "New preset"),
  );
  await tick();
  q = shown.at(-1);
  q.value = "My ML";
  q.fire("accept");
  const draft = await pending;
  assert.equal(draft.label, "My ML");
  await store.finalize({ ...draft, selectedLibraryIds: ["scikit-learn"] }, {});
  shown = [];
  const reopened = presets.pickPreset(templates, draft.userPresetId, false, {
    state: { variants: {} },
    storage: new PresetStore(ctx),
  });
  await tick();
  q = shown.at(-1);
  const row = q.items.find((item) => item.family === draft.userPresetId);
  assert.equal(row.label, "My ML");
  q.selectedItems = [row];
  q.fire("accept");
  assert.equal((await reopened).userPresetId, draft.userPresetId);
});

test("restoring a preset in Step 2 clears only its stored choices", async () => {
  const templates = await repository.loadTemplates(
    mock.Uri.file(require("node:path").resolve(__dirname, "..")),
  );
  const { PresetStore } = require("../out/presetStore");
  const data = new Map(),
    ctx = {
      globalState: {
        get: (key, fallback) => data.get(key) ?? fallback,
        update: async (key, value) => data.set(key, structuredClone(value)),
      },
    };
  const store = new PresetStore(ctx),
    ml = templates.find((t) => t.id === "machine-learning"),
    ds = templates.find((t) => t.id === "data-science");
  await store.rememberSteps(ml, { "python-version": "3.12" });
  await store.rememberSteps(ds, { "python-version": "3.11" });
  const state = { variants: { "machine-learning": "xgboost" } };
  shown = [];
  const flow = presets.pickPreset(templates, "machine-learning", false, {
    state,
    storage: store,
  });
  await tick();
  const q = shown.at(-1),
    row = q.items.find((item) => item.family === "machine-learning");
  q.fire("item", { item: row, button: row.buttons[0] });
  await tick();
  assert.deepEqual(new PresetStore(ctx).read(ml).steps, {});
  assert.equal(new PresetStore(ctx).read(ds).steps["python-version"], "3.11");
  assert.equal(state.variants["machine-learning"], undefined);
  q.hide();
  await flow;
});

test("a fresh wizard restores Step 3 only in suggested groups and a newly chosen ML variant wins over old model memory", async () => {
  const templates = await repository.loadTemplates(
    mock.Uri.file(require("node:path").resolve(__dirname, "..")),
  );
  const { PresetStore } = require("../out/presetStore"),
    {
      chooseTemplateWithLibraries,
      templateLibraries,
    } = require("../out/templateSelection"),
    { applyPresetVariant } = require("../out/presetVariants");
  const data = new Map(),
    ctx = {
      globalState: {
        get: (key, fallback) => data.get(key) ?? fallback,
        update: async (key, value) => data.set(key, structuredClone(value)),
      },
    };
  const store = new PresetStore(ctx),
    ml = applyPresetVariant(templates, "machine-learning", "all");
  await store.rememberLibraries(
    ml,
    templateLibraries(ml).map((lib) => lib.id),
    ["polars", "scikit-learn", "tensorflow"],
    [],
  );
  const flow = nav.withNavigation(() =>
    chooseTemplateWithLibraries(
      templates,
      "machine-learning",
      undefined,
      [],
      undefined,
      {
        state: { variants: { "machine-learning": "xgboost" } },
        storage: new PresetStore(ctx),
      },
    ),
  );
  await tick();
  let q = shown.at(-1);
  q.selectedItems = [
    q.items.find((item) => item.family === "machine-learning"),
  ];
  q.fire("accept");
  await tick();
  q = shown.at(-1);
  assert.match(q.title, /Step 3/);
  q.fire("select", q.selectedItems);
  q.fire("accept");
  const result = await flow;
  assert.ok(result.selectedLibraryIds.includes("polars"));
  assert.ok(result.selectedLibraryIds.includes("xgboost"));
  assert.ok(!result.selectedLibraryIds.includes("scikit-learn"));
  assert.ok(!result.selectedLibraryIds.includes("tensorflow"));
});

test("deleting a user preset asks for confirmation, preserves cancellation, and returns to the preset list", async () => {
  const templates = await repository.loadTemplates(
    mock.Uri.file(require("node:path").resolve(__dirname, "..")),
  );
  const { PresetStore } = require("../out/presetStore");
  const data = new Map(),
    ctx = {
      globalState: {
        get: (key, fallback) => data.get(key) ?? fallback,
        update: async (key, value) => data.set(key, structuredClone(value)),
      },
    };
  const store = new PresetStore(ctx),
    base = templates.find((t) => t.id === "minimal"),
    draft = store.draft(base, "Delete me");
  await store.finalize(draft, {});
  const oldPick = mock.window.showQuickPick,
    oldWarning = mock.window.showWarningMessage;
  let confirmed = false,
    prompts = 0;
  mock.window.showQuickPick = async (rows, options) => {
    assert.equal(options.title, "Delete user preset");
    assert.equal(rows.length, 1);
    assert.equal(rows[0].key, draft.userPresetId);
    return rows[0];
  };
  mock.window.showWarningMessage = async (text, options) => {
    prompts++;
    assert.equal(options.modal, true);
    return confirmed ? "Delete" : "Cancel";
  };
  try {
    shown = [];
    const flow = presets.pickPreset(templates, undefined, false, {
      state: { variants: {} },
      storage: store,
    });
    await tick();
    let q = shown.at(-1);
    q.fire(
      "button",
      q.buttons.find((button) => button.tooltip === "Delete user preset"),
    );
    await tick();
    q = shown.at(-1);
    assert.ok(q.items.some((item) => item.family === draft.userPresetId));
    confirmed = true;
    q.fire(
      "button",
      q.buttons.find((button) => button.tooltip === "Delete user preset"),
    );
    await tick();
    q = shown.at(-1);
    assert.match(q.title, /Step 2/);
    assert.ok(!q.items.some((item) => item.family === draft.userPresetId));
    assert.equal(new PresetStore(ctx).contains(draft.userPresetId), false);
    assert.equal(prompts, 2);
    q.hide();
    await flow;
  } finally {
    mock.window.showQuickPick = oldPick;
    mock.window.showWarningMessage = oldWarning;
  }
});
test("creating a preset saves without producing project options and returns directly to Step 2", async () => {
  mock.workspace.getConfiguration = () => ({
    get: (_key, fallback) => fallback,
  });
  const root = mock.Uri.file(require("node:path").resolve(__dirname, ".."));
  const templates = await repository.loadTemplates(root);
  const { loadModules, runProjectWizard, PresetStore } = withVscode(
    mock,
    () => ({
      loadModules: require("../out/moduleRepository").loadModules,
      runProjectWizard: require("../out/wizard").runProjectWizard,
      PresetStore: require("../out/presetStore").PresetStore,
    }),
  );
  const modules = await loadModules(root),
    data = new Map();
  const ctx = {
    subscriptions: [],
    globalState: {
      get: (key, fallback) => data.get(key) ?? fallback,
      update: async (key, value) => data.set(key, structuredClone(value)),
    },
  };
  const oldDialog = mock.window.showOpenDialog,
    oldInfo = mock.window.showInformationMessage;
  let folders = 0;
  mock.window.showOpenDialog = async () => {
    folders++;
    return [root];
  };
  mock.window.showInformationMessage = async () => {};
  const current = async () => {
    await tick();
    return shown.at(-1);
  };
  const accept = (q) => q.fire("accept");
  try {
    shown = [];
    const flow = runProjectWizard(ctx, templates, modules);
    let q = await current();
    q.fire(
      "button",
      q.buttons.find((button) => button.tooltip === "New preset"),
    );
    q = await current();
    q.value = "Saved without project";
    accept(q);
    q = await current();
    assert.match(q.title, /Step 3/);
    accept(q);
    q = await current();
    assert.match(q.title, /capabilities/);
    accept(q);
    q = await current();
    assert.match(q.title, /Execution environment/);
    q.selectedItems = [q.items.find((item) => item.id === "spark-connect")];
    accept(q);
    q = await current();
    assert.match(q.title, /Python environment manager/);
    q.selectedItems = [q.items.find((item) => item.id === "uv")];
    accept(q);
    q = await current();
    assert.match(q.title, /Library manager/);
    q.fire("select", q.selectedItems);
    accept(q);
    q = await current();
    assert.match(q.title, /Save preset/);
    for (const id of ["quality", "automation", "distribution"]) {
      q.fire("item", { item: q.items.find((i) => i.id === id) });
      q.fire("select", q.selectedItems);
    }
    for (const id of ["ruff", "github-actions", "package-build"])
      assert.ok(q.items.some((i) => i.id === "dev:" + id));
    q.fire("select", [
      ...q.selectedItems.filter((i) => !i.id.startsWith("dev:")),
      ...q.items.filter((i) =>
        ["dev:ruff", "dev:github-actions", "dev:package-build"].includes(i.id),
      ),
    ]);
    q.fire("select", q.selectedItems);
    assert.equal(q.value, "Saved without project");
    q.fire("select", q.selectedItems);
    accept(q);
    q = await current();
    assert.match(q.title, /Step 2/);
    const store = new PresetStore(ctx);
    assert.equal(
      store.users(templates.find((t) => t.id === "minimal")).length,
      1,
    );
    assert.equal(
      q.items.filter((item) => item.label === "Saved without project").length,
      1,
    );
    assert.equal(folders, 1);
    q.hide();
    assert.equal(await flow, undefined); // provisioning receives no project request
  } finally {
    mock.window.showOpenDialog = oldDialog;
    mock.window.showInformationMessage = oldInfo;
  }
});

test("Databricks is an environment choice rather than a capability and remembers its selection", async () => {
  const { chooseCapabilities, chooseWorkEnvironment, loadModules } = withVscode(
    mock,
    () => ({
      chooseCapabilities: require("../out/capabilityPicker").chooseCapabilities,
      chooseWorkEnvironment: require("../out/workEnvironmentWizard")
        .chooseWorkEnvironment,
      loadModules: require("../out/moduleRepository").loadModules,
    }),
  );
  const modules = await loadModules(
    mock.Uri.file(require("node:path").resolve(__dirname, "..")),
  );
  let memory = {};
  shown = [];
  const flow = nav.withNavigation(async () => {
    nav.setChoiceMemory("ml", {}, async (saved) => (memory = saved));
    const capabilities = await chooseCapabilities(modules, [
      "databricks",
      "quarto",
    ]);
    const environment = await chooseWorkEnvironment();
    return { capabilities, environment };
  });
  await tick();
  let q = shown.at(-1);
  assert.ok(!q.items.some((item) => item.module?.id === "databricks"));
  q.fire("accept");
  await tick();
  q = shown.at(-1);
  assert.match(q.title, /Step 6: Work environment/);
  q.selectedItems = [q.items.find((item) => item.id === "databricks")];
  q.fire("accept");
  const result = await flow;
  assert.equal(result.environment, "databricks");
  assert.ok(!result.capabilities.includes("databricks"));
  const second = nav.withNavigation(() => {
    nav.setChoiceMemory("ml", memory, async () => {});
    return chooseWorkEnvironment();
  });
  await tick();
  q = shown.at(-1);
  assert.equal(q.activeItems[0].id, "databricks");
  q.hide();
  await second;
});

test("capabilities contain program features and local infrastructure stays outside workspace execution", async () => {
  const { chooseCapabilities, chooseInfrastructure, loadModules } = withVscode(
    mock,
    () => ({
      chooseCapabilities: require("../out/capabilityPicker").chooseCapabilities,
      chooseInfrastructure: require("../out/workEnvironmentWizard")
        .chooseInfrastructure,
      loadModules: require("../out/moduleRepository").loadModules,
    }),
  );
  const modules = await loadModules(
    mock.Uri.file(require("node:path").resolve(__dirname, "..")),
  );
  shown = [];
  const flow = nav.withNavigation(() => chooseCapabilities(modules));
  await tick();
  let q = shown.at(-1);
  assert.ok(!q.items.some((item) => item.module?.id === "quarto"));
  q.fire("item", {
    item: q.items.find((i) => i.groupKey === "Reports and experiment tracking"),
  });
  q.fire("select", q.selectedItems);
  assert.ok(q.items.some((item) => item.module?.id === "quarto"));
  assert.ok(
    !q.items.some((item) =>
      [
        "pyspark-local",
        "spark-connect",
        "github-actions",
        "package-build",
        "package-publish",
      ].includes(item.module?.id),
    ),
  );
  q.fire("accept");
  await flow;
  const before = shown.length;
  assert.deepEqual(await chooseInfrastructure("databricks", modules), []);
  assert.equal(shown.length, before);
  const local = nav.withNavigation(() =>
    chooseInfrastructure("local", modules, [], true),
  );
  await tick();
  q = shown.at(-1);
  assert.deepEqual(q.items.map((item) => item.module.id).sort(), [
    "spark-connect",
  ]);
  q.selectedItems = [];
  q.fire("accept");
  assert.deepEqual(await local, ["jupyter"]);
});

test("MLflow reports and API provider groups use the requested capability order", async () => {
  const { chooseCapabilities, loadModules } = withVscode(mock, () => ({
    chooseCapabilities: require("../out/capabilityPicker").chooseCapabilities,
    loadModules: require("../out/moduleRepository").loadModules,
  }));
  const modules = await loadModules(
    mock.Uri.file(require("node:path").resolve(__dirname, "..")),
  );
  shown = [];
  const flow = nav.withNavigation(() =>
    chooseCapabilities(modules, ["mlflow"]),
  );
  await tick();
  const q = shown.at(-1),
    headers = q.items
      .filter((item) => item.groupKey && !item.groupKey.includes(" / "))
      .map((item) => item.groupKey);
  assert.ok(headers.includes("Reports and experiment tracking"));
  assert.equal(
    headers.indexOf("Visualisation"),
    headers.indexOf("Reports and experiment tracking") + 1,
  );
  assert.ok(!headers.includes("AI providers"));
  q.fire("item", {
    item: q.items.find((i) => i.groupKey === "APIs and communication"),
  });
  q.fire("select", q.selectedItems);
  assert.ok(
    q.items.some((i) => i.groupKey === "APIs and communication / AI providers"),
  );
  const providerGroup = q.items.find(
    (i) => i.groupKey === "APIs and communication / AI providers",
  );
  assert.equal(
    providerGroup.label.length - providerGroup.label.trimStart().length,
    4,
  );
  assert.equal(
    providerGroup.detail.length - providerGroup.detail.trimStart().length,
    4,
  );
  q.fire("item", { item: providerGroup });
  q.fire("select", q.selectedItems);
  for (const item of q.items.filter(
    (i) => i.module?.id.startsWith("ai-") && !i.groupKey,
  )) {
    assert.equal(item.label.length - item.label.trimStart().length, 8);
    assert.equal(item.detail.length - item.detail.trimStart().length, 8);
  }
  q.fire("item", {
    item: q.items.find((i) => i.groupKey === "Reports and experiment tracking"),
  });
  q.fire("select", q.selectedItems);
  assert.ok(q.items.some((item) => item.module?.id === "mlflow"));
  q.fire("accept");
  assert.ok((await flow).includes("mlflow"));
});

test("combined local configuration enforces one manager, validates version, and keeps required Quarto infrastructure", async () => {
  const { chooseLocalConfiguration } = withVscode(mock, () =>
    require("../out/localEnvironmentWizard"),
  );
  const modules = await withVscode(mock, () =>
    require("../out/moduleRepository"),
  ).loadModules(mock.Uri.file(require("node:path").resolve(__dirname, "..")));
  shown = [];
  let values = {};
  const flow = nav.withNavigation(() => {
    nav.setChoiceMemory("local-test", {}, async (saved) => (values = saved));
    return chooseLocalConfiguration("uv", "3.12", modules, [], undefined, true);
  });
  await tick();
  const q = shown.at(-1);
  assert.ok(q.items.every((item) => item.alwaysShow));
  q.fire("select", q.selectedItems);
  assert.equal(q.value, "");
  q.fire("select", [
    q.items.find((item) => item.id === "manager:uv"),
    q.items.find((item) => item.id === "manager:poetry"),
  ]);
  assert.deepEqual(
    q.selectedItems
      .filter((item) => item.id?.startsWith("manager:"))
      .map((item) => item.id),
    ["manager:poetry"],
  );
  q.fire("accept");
  const result = await flow;
  assert.equal(result.projectManager, "poetry");
  assert.deepEqual(result.infrastructure, []);
  assert.equal(values["python-version"], "3.12");
  assert.ok(values["local-configuration"].includes("manager:poetry"));
});

test("Machine Learning nests Models, tools and AutoML while search and selection retain hidden libraries", async () => {
  shown = [];
  let expand;
  const flow = nav.withNavigation(() =>
    libraries.chooseLibraryGroups(
      "ML",
      ["scikit-learn"],
      (_q, t) => (expand = t),
    ),
  );
  await tick();
  const q = shown.at(-1);
  assert.ok(q.items.some((item) => item.groupId === "machine-learning"));
  assert.ok(
    !q.items.some((item) =>
      ["ml", "ml-tools", "automl"].includes(item.groupId),
    ),
  );
  assert.match(
    q.items.find((item) => item.groupId === "machine-learning").detail,
    /scikit-learn/,
  );
  expand("machine-learning");
  q.fire("select", q.selectedItems);
  assert.deepEqual(
    q.items
      .filter((item) => ["ml", "ml-tools", "automl"].includes(item.groupId))
      .map((item) => item.groupId),
    ["ml", "ml-tools", "automl"],
  );
  assert.ok(!q.items.some((item) => item.libraryId === "h2o"));
  expand("automl");
  q.fire("select", q.selectedItems);
  assert.ok(
    q.items
      .find((item) => item.groupId === "automl")
      .detail.startsWith("\u00a0".repeat(4)),
  );
  assert.ok(
    q.items
      .find((item) => item.libraryId === "h2o")
      .detail.startsWith("\u00a0".repeat(8)),
  );
  q.fire("select", [
    ...q.selectedItems,
    q.items.find((item) => item.libraryId === "h2o"),
  ]);
  q.fire("select", q.selectedItems);
  assert.match(
    q.items.find((item) => item.groupId === "machine-learning").detail,
    /H2O/,
  );
  expand("machine-learning");
  q.fire("select", q.selectedItems);
  q.value = "TPOT";
  q.fire("value", "TPOT");
  q.fire("select", q.selectedItems);
  assert.ok(q.items.some((item) => item.libraryId === "tpot"));
  q.value = "";
  q.fire("value", "");
  q.fire("select", q.selectedItems);
  assert.ok(!q.items.some((item) => item.groupId === "automl"));
  q.fire("accept");
  assert.deepEqual((await flow).sort(), ["scikit-learn", "h2o"].sort());
});

test("statistical methods have five collapsed subgroups and search finds multi-equation methods and Stan", async () => {
  shown = [];
  let expand;
  const flow = nav.withNavigation(() =>
    libraries.chooseLibraryGroups(
      "Statistics",
      ["statsmodels", "pymc"],
      (_q, t) => (expand = t),
    ),
  );
  await tick();
  const q = shown.at(-1);
  assert.ok(q.items.some((item) => item.groupId === "statistical-methods"));
  assert.ok(!q.items.some((item) => item.groupId === "bayesian"));
  expand("statistical-methods");
  q.fire("select", q.selectedItems);
  const ids = [
    "statistics",
    "econometrics",
    "bayesian",
    "optimisation",
    "survival",
  ];
  assert.deepEqual(
    q.items
      .filter((item) => ids.includes(item.groupId))
      .map((item) => item.groupId),
    ids,
  );
  expand("bayesian");
  q.fire("select", q.selectedItems);
  const stan = q.items.find((item) => item.libraryId === "cmdstanpy");
  assert.match(stan.label, /Stan/);
  assert.match(stan.detail, /CmdStan.*C\+\+/);
  q.fire("select", [...q.selectedItems, stan]);
  q.fire("select", q.selectedItems);
  q.value = "3SLS";
  q.fire("value", "3SLS");
  q.fire("select", q.selectedItems);
  const systems = q.items.find((item) => item.libraryId === "linearmodels");
  assert.match(systems.detail, /SUR, 3SLS and system GMM/);
  q.fire("accept");
  assert.ok((await flow).includes("cmdstanpy"));
});

test("development tooling cannot restore or bulk-select GitHub Actions when setup disables Git", async () => {
  shown = [];
  const flow = nav.withNavigation(async () => {
    nav.setChoiceMemory("test", { setup: ["packages"] }, async () => {});
    await nav.saveChoice("setup", ["packages"]);
    return nav.quickPick(
      [
        {
          label: "GitHub Actions",
          module: { id: "github-actions" },
          picked: true,
        },
        { label: "pre-commit", module: { id: "pre-commit" } },
      ],
      {
        title: "Python Project Creator — Step 5: Development tooling — Tools",
        canPickMany: true,
      },
    );
  });
  await tick();
  const q = shown.at(-1);
  q.fire("select", q.selectedItems);
  assert.match(
    q.items.find((i) => i.groupKey === "Automation and CI").detail,
    /^0\/2/,
  );
  q.fire(
    "button",
    q.buttons.find((b) => b.tooltip?.startsWith("Select all")),
  );
  q.fire("select", q.selectedItems);
  q.fire("accept");
  assert.deepEqual(
    (await flow).map((i) => i.module.id),
    ["pre-commit"],
  );
});

test("execution source contains exactly four choices; Spark manager and version belong to Step 6", async () => {
  const { chooseExecutionSource } = withVscode(mock, () =>
    require("../out/localEnvironmentWizard"),
  );
  shown = [];
  const flow = nav.withNavigation(() =>
    chooseExecutionSource({ kind: "windows", projectPath: "C:/test" }, "3.12"),
  );
  await tick();
  const q = shown.at(-1);
  assert.match(q.title, /Step 5/);
  assert.equal(q.value ?? "", "");
  assert.deepEqual(
    q.items.map((i) => i.id),
    ["existing", "local", "spark-connect", "databricks"],
  );
  q.selectedItems = [q.items.find((i) => i.id === "spark-connect")];
  q.fire("accept");
  await tick();
  const m = shown.at(-1);
  assert.match(m.title, /Step 6/);
  assert.equal(m.value, "3.12");
  assert.deepEqual(
    m.items.map((i) => i.id),
    ["uv", "poetry", "pdm", "hatch", "conda"],
  );
  m.selectedItems = [m.items.find((i) => i.id === "pdm")];
  m.value = "wrong";
  m.fire("accept");
  assert.ok(!m.disposed);
  m.value = "3.13";
  m.fire("accept");
  const result = await flow;
  assert.equal(result.sparkConnect, true);
  assert.equal(result.python.provider, "pdm");
  assert.equal(result.pythonVersion, "3.13");
});
test("Databricks skips Python manager and version", async () => {
  const { chooseExecutionSource } = withVscode(mock, () =>
    require("../out/localEnvironmentWizard"),
  );
  shown = [];
  const flow = nav.withNavigation(() =>
    chooseExecutionSource({ kind: "windows", projectPath: "C:/test" }, "3.12"),
  );
  await tick();
  const q = shown.at(-1);
  q.selectedItems = [q.items.find((i) => i.id === "databricks")];
  q.fire("accept");
  assert.deepEqual(await flow, { environment: "databricks" });
  assert.equal(shown.length, 1);
});

test("combined setup preserves developer and save memory and clears hidden CI immediately without Git", async () => {
  const modules = await withVscode(mock, () =>
    require("../out/moduleRepository"),
  ).loadModules(mock.Uri.file(require("node:path").resolve(__dirname, "..")));
  shown = [];
  let saved;
  const flow = nav.withNavigation(() => {
    nav.setChoiceMemory(
      "combined",
      {
        setup: ["git"],
        "development-tools": ["ruff", "github-actions"],
        "on-save": ["format"],
      },
      async (values) => (saved = values),
    );
    return setup.pickProjectSetup(undefined, false, {
      step: 7,
      suggestedName: "combined",
      validate: () => undefined,
      development: modules.filter((m) => m.category === "development"),
    });
  });
  await tick();
  const q = shown.at(-1);
  q.fire("select", q.selectedItems);
  assert.match(q.title, /Step 7: Development and project setup/);
  assert.equal(q.items.find((i) => i.kind !== -1).id, "git");
  q.fire("item", { item: q.items.find((i) => i.id === "quality") });
  q.fire("select", q.selectedItems);
  for (const id of ["dev:pydantic", "dev:pydantic-settings", "format", "fix"])
    assert.ok(q.items.some((i) => i.id === id));
  assert.ok(!q.items.some((i) => i.id === "onSave"));
  for (const id of [
    "quality",
    "automation",
    "distribution",
    "installation",
    "editor",
  ])
    assert.match(q.items.find((i) => i.id === id).detail, /^\d+\/\d+ /);
  assert.match(q.items.find((i) => i.id === "distribution").detail, /^0\/2 /);

  for (const id of ["automation", "distribution", "installation"]) {
    q.fire("item", { item: q.items.find((i) => i.id === id) });
    q.fire("select", q.selectedItems);
  }
  q.fire("select", [
    ...q.selectedItems,
    q.items.find((i) => i.id === "dev:package-build"),
  ]);
  q.fire("select", q.selectedItems);
  assert.match(q.items.find((i) => i.id === "distribution").detail, /^1\/2 /);
  q.fire(
    "select",
    q.selectedItems.filter((i) => i.id !== "dev:package-build"),
  );
  q.fire("select", q.selectedItems);
  assert.match(q.items.find((i) => i.id === "distribution").detail, /^0\/2 /);
  for (const id of [
    "dev:ruff",
    "dev:pydantic",
    "format",
    "fix",
    "dev:github-actions",
    "dev:package-build",
    "packages",
    "open",
    "extensions",
  ]) {
    const item = q.items.find((i) => i.id === id);
    assert.equal(item.label.length - item.label.trimStart().length, 4, id);
    assert.equal(item.detail.length - item.detail.trimStart().length, 4, id);
  }
  q.fire("item", { item: q.items.find((i) => i.id === "automation") });
  q.fire("select", q.selectedItems);

  q.fire("item", { item: q.items.find((i) => i.id === "editor") });
  q.fire("select", q.selectedItems);
  for (const id of ["template-example", "debug", "tasks"]) {
    const item = q.items.find((i) => i.id === id);
    assert.ok(item.label.startsWith("    "));
    assert.ok(item.detail.startsWith("\u00a0".repeat(4)));
  }
  assert.match(
    q.items.find((i) => i.id === "tasks").detail.trimStart(),
    /^0\/10 /,
  );
  q.fire("item", { item: q.items.find((i) => i.id === "tasks") });
  q.fire("select", q.selectedItems);
  assert.ok(
    q.items.find((i) => i.id === "task:tests").label.startsWith("        "),
  );

  assert.deepEqual(
    q.items
      .filter((i) =>
        [
          "quality",
          "automation",
          "distribution",
          "installation",
          "editor",
        ].includes(i.id),
      )
      .map((i) => i.id),
    ["quality", "automation", "distribution", "installation", "editor"],
  );
  q.fire(
    "select",
    q.selectedItems.filter((i) => i.id !== "git"),
  );
  q.fire("select", q.selectedItems);
  q.fire("item", { item: q.items.find((i) => i.id === "automation") });
  q.fire("select", q.selectedItems);
  assert.equal(
    q.items.find((i) => i.id === "dev:github-actions").picked,
    false,
  );
  q.fire("select", [
    ...q.selectedItems,
    q.items.find((i) => i.id === "dev:github-actions"),
  ]);
  q.fire("select", q.selectedItems);
  assert.equal(
    q.items.find((i) => i.id === "dev:github-actions").picked,
    false,
  );
  q.fire("accept");
  const chosen = await flow;
  assert.ok(chosen.has("dev:ruff"));
  assert.ok(chosen.has("format"));
  assert.ok(!chosen.has("fix"));
  assert.deepEqual(saved["development-tools"], ["ruff"]);
  assert.deepEqual(saved["on-save"], ["format"]);
});

test("Existing Python selects an executable and skips the manager/version picker", async () => {
  const executablePicker = withVscode(mock, () =>
    require("../out/executablePicker"),
  );
  const original = executablePicker.chooseExecutable;
  executablePicker.chooseExecutable = async () => "C:/Python/python.exe";
  try {
    const { chooseExecutionSource } = withVscode(mock, () =>
      require("../out/localEnvironmentWizard"),
    );
    shown = [];
    const flow = nav.withNavigation(() =>
      chooseExecutionSource({ kind: "windows", projectPath: "C:/test" }),
    );
    await tick();
    const q = shown.at(-1);
    q.selectedItems = [q.items.find((i) => i.id === "existing")];
    q.fire("accept");
    const result = await flow;
    assert.equal(result.python.provider, "existing");
    assert.equal(result.python.executable, "C:/Python/python.exe");
    assert.equal(result.pythonVersion, undefined);
    assert.equal(shown.length, 1);
  } finally {
    executablePicker.chooseExecutable = original;
  }
});
test("Back from Spark manager returns to execution environment and Databricks skips manager", async () => {
  const { chooseExecutionSource } = withVscode(mock, () =>
    require("../out/localEnvironmentWizard"),
  );
  shown = [];
  const flow = nav.withNavigation(() =>
    chooseExecutionSource({ kind: "windows", projectPath: "C:/test" }, "3.12"),
  );
  await tick();
  let q = shown.at(-1);
  q.selectedItems = [q.items.find((i) => i.id === "spark-connect")];
  q.fire("accept");
  await tick();
  q = shown.at(-1);
  assert.match(q.title, /Step 6/);
  q.fire("button", mock.QuickInputButtons.Back);
  await tick();
  q = shown.at(-1);
  assert.match(q.title, /Step 5/);
  q.selectedItems = [q.items.find((i) => i.id === "databricks")];
  q.fire("accept");
  assert.deepEqual(await flow, { environment: "databricks" });
});

test("Local has independent Python and library managers without Spark capability", async () => {
  const { chooseExecutionSource, chooseLocalConfiguration } = withVscode(
    mock,
    () => require("../out/localEnvironmentWizard"),
  );
  shown = [];
  const flow = nav.withNavigation(async () => {
    const source = await chooseExecutionSource(
      { kind: "windows", projectPath: "C:/test" },
      "3.12",
    );
    const libraries = await chooseLocalConfiguration(
      source.python.provider,
      source.pythonVersion,
      [],
      [],
      source.pythonVersion,
    );
    return { source, libraries };
  });
  await tick();
  let q = shown.at(-1);
  q.selectedItems = [q.items.find((i) => i.id === "local")];
  q.fire("accept");
  await tick();
  q = shown.at(-1);
  assert.match(q.title, /Step 6/);
  q.selectedItems = [q.items.find((i) => i.id === "uv")];
  q.fire("accept");
  await tick();
  q = shown.at(-1);
  assert.match(q.title, /Step 7: Library manager/);
  assert.equal(q.value, "");
  q.fire("select", [q.items.find((i) => i.id === "manager:poetry")]);
  q.fire("accept");
  const result = await flow;
  assert.equal(result.source.python.provider, "uv");
  assert.equal(result.source.sparkConnect, false);
  assert.equal(result.libraries.projectManager, "poetry");
  assert.equal(result.libraries.pythonVersion, "3.12");
});
