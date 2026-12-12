const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { createVscodeMock, withVscode } = require("./helpers/vscode.cjs");
const mock = createVscodeMock();
const { PresetStore, loadTemplates, safeChoiceValues } = withVscode(
  mock,
  () => ({
    PresetStore: require("../out/presetStore").PresetStore,
    loadTemplates: require("../out/templateRepository").loadTemplates,
    safeChoiceValues: require("../out/presetMemoryValues").safeChoiceValues,
  }),
);
function context() {
  const data = new Map();
  return {
    globalState: {
      get: (key, fallback) => data.get(key) ?? fallback,
      update: async (key, value) => data.set(key, structuredClone(value)),
    },
  };
}
const root = mock.Uri.file(path.resolve(__dirname, ".."));
test("preset memory survives restart, retains empty groups, excludes non-suggested groups and isolates presets", async () => {
  const templates = await loadTemplates(root);
  const ml = templates.find((t) => t.id === "machine-learning");
  const ds = templates.find((t) => t.id === "data-science");
  const ctx = context();
  let store = new PresetStore(ctx);
  await store.rememberLibraries(
    ml,
    ["numpy", "pandas", "scikit-learn"],
    ["polars", "torch", "pymc", "transformers"],
    ["polars>=1", "torch", "requests"],
  );
  await store.rememberSteps(ml, {
    setup: ["format"],
    "python-version": "3.12",
    "Python Project Creator — Step 4: Project capabilities": ["quarto"],
  });
  await store.rememberLibraries(ds, ["numpy", "pandas"], ["pandas"], []);
  store = new PresetStore(ctx);
  assert.deepEqual(store.read(ml).libraries, ["polars"]);
  assert.deepEqual(store.read(ml).extras, ["polars>=1"]);
  assert.deepEqual(store.read(ds).libraries, ["pandas"]);
  assert.deepEqual(
    store.read(ml).steps[
      "Python Project Creator — Step 4: Project capabilities"
    ],
    ["quarto"],
  );
  await store.rememberLibraries(
    ml,
    ["numpy", "pandas", "scikit-learn"],
    [],
    [],
  );
  assert.deepEqual(new PresetStore(ctx).read(ml).libraries, []);
  const oldScope = store.scope(ml);
  await store.reset(ml);
  assert.notEqual(new PresetStore(ctx).scope(ml), oldScope);
  assert.equal(new PresetStore(ctx).read(ml).libraries, undefined);
  assert.deepEqual(new PresetStore(ctx).read(ds).libraries, ["pandas"]);
});
test("a user preset has immutable initial defaults, independent subsequent memory and reset", async () => {
  const base = (await loadTemplates(root)).find((t) => t.id === "minimal");
  const ctx = context();
  let store = new PresetStore(ctx);
  const draft = store.draft(base, "My analysis");
  assert.equal(store.users(base).length, 0);
  await store.finalize(
    {
      ...draft,
      selectedLibraryIds: ["polars", "torch"],
      additionalRequirements: ["rich>=13"],
    },
    { setup: ["format"], "python-version": "3.12" },
  );
  store = new PresetStore(ctx);
  const saved = store.users(base)[0];
  assert.equal(saved.id, "minimal"); // compatible project template identity
  assert.equal(saved.userPresetId, draft.userPresetId);
  assert.deepEqual(store.read(saved).libraries, ["polars", "torch"]);
  await store.rememberLibraries(
    saved,
    ["polars", "torch"],
    ["pandas", "tensorflow", "pymc"],
    ["rich>=14"],
  );
  assert.deepEqual(store.read(saved).libraries, ["pandas", "tensorflow"]);
  await store.reset(saved);
  assert.deepEqual(store.read(saved).libraries, ["polars", "torch"]);
  assert.deepEqual(store.read(saved).extras, ["rich>=13"]);
  assert.equal(store.read(saved).steps["python-version"], "3.12");
});
test("disabled remembering leaves stored choices untouched and does not remove explicit user presets", async () => {
  const base = (await loadTemplates(root)).find((t) => t.id === "minimal");
  const ctx = context();
  const active = new PresetStore(ctx);
  await active.rememberSteps(base, { "python-version": "3.12" });
  const disabled = new PresetStore(ctx, false);
  assert.deepEqual(disabled.read(base).steps, {});
  await disabled.rememberSteps(base, { "python-version": "3.11" });
  assert.equal(new PresetStore(ctx).read(base).steps["python-version"], "3.12");
});
test("only explicitly allowed choices are persisted; names, paths, credentials and arbitrary inputs are rejected", () => {
  assert.deepEqual(
    safeChoiceValues({
      "python-version": "3.12",
      setup: ["name:private", "git", "token"],
      apiKey: "secret",
      "input:Workspace URL": "secret",
      "Python Project Creator — Step 7: Python manager": ["uv", "secret"],
    }),
    {
      "python-version": "3.12",
      setup: ["git"],
      "on-save": [],
      "Python Project Creator — Step 7: Python manager": ["uv"],
      "Python Project Creator — Step 6: Execution source": ["uv"],
      "Python Project Creator — Step 5: Execution source": ["uv"],
    },
  );
});

test("AI compute preferences are bounded values without cached wheel URLs", async () => {
  const base = (await loadTemplates(root)).find((t) => t.id === "minimal");
  const ctx = context(),
    store = new PresetStore(ctx);
  await store.rememberAi(base, {
    kerasBackend: "torch",
    torchIndex: "https://download.pytorch.org/whl/cpu",
    tensorflowGpu: false,
    wheelRequirements: ["token"],
    wheelTarget: "secret",
  });
  assert.deepEqual(new PresetStore(ctx).read(base).ai, {
    kerasBackend: "torch",
    torchIndex: "https://download.pytorch.org/whl/cpu",
    tensorflowGpu: false,
  });
});

test("legacy Databricks capability and manager preferences migrate to the environment stage", () => {
  const migrated = safeChoiceValues({
    "Python Project Creator — Step 4: Project capabilities": [
      "databricks",
      "quarto",
    ],
    "Python Project Creator — Step 5: Python manager": ["uv"],
    "Python Project Creator — Step 7: Project manager": ["poetry"],
    "Python Project Creator — Step 8: Development tooling — Custom": ["ruff"],
  });
  assert.deepEqual(
    migrated["Python Project Creator — Step 6: Work environment"],
    ["databricks"],
  );
  assert.deepEqual(
    migrated["Python Project Creator — Step 4: Project capabilities"],
    ["quarto"],
  );
  assert.deepEqual(
    migrated["Python Project Creator — Step 7: Python manager"],
    ["uv"],
  );
  assert.deepEqual(
    migrated["Python Project Creator — Step 9: Project manager"],
    ["poetry"],
  );
  assert.deepEqual(
    migrated["Python Project Creator — Step 5: Development tooling — Tools"],
    ["ruff"],
  );
  assert.deepEqual(
    safeChoiceValues({
      ...migrated,
      "Python Project Creator — Step 6: Work environment": ["local"],
    })["Python Project Creator — Step 6: Work environment"],
    ["local"],
  );
});

test("legacy infrastructure and CI/package selections move to their new sections", () => {
  const migrated = safeChoiceValues({
    "Python Project Creator — Step 4: Project capabilities": [
      "quarto",
      "jupyter",
      "github-actions",
      "package-build",
    ],
    "Python Project Creator — Step 9: Development tooling": ["standard"],
  });
  assert.deepEqual(
    migrated["Python Project Creator — Step 4: Project capabilities"],
    ["quarto", "jupyter"],
  );
  assert.deepEqual(
    migrated[
      "Python Project Creator — Step 6.1: Local execution infrastructure"
    ],
    undefined,
  );
  assert.deepEqual(
    migrated["Python Project Creator — Step 5: Development tooling"],
    ["custom"],
  );
  assert.deepEqual(
    migrated["Python Project Creator — Step 5: Development tooling — Tools"],
    ["ruff", "pytest", "pre-commit", "github-actions", "package-build"],
  );
});

test("legacy AI capability selections migrate into remembered framework libraries", async () => {
  const templates = await loadTemplates(root),
    template = templates.find((t) => t.id === "llm-application");
  const state = {
    memories: {
      "llm-application": {
        libraries: ["pydantic"],
        steps: {
          "Python Project Creator — Step 4: Project capabilities": [
            "ai-langgraph",
          ],
        },
      },
    },
    users: [],
  };
  const ctx = { globalState: { get: () => state, update: async () => {} } };
  const memory = new PresetStore(ctx).read(template);
  assert.deepEqual(memory.libraries, ["pydantic", "langgraph"]);
  assert.deepEqual(
    memory.steps["Python Project Creator — Step 4: Project capabilities"],
    [],
  );
});

test("visual ML nesting does not extend model/tool memory to AutoML", () => {
  const { rememberedLibraries } = require("../out/presetStore");
  assert.deepEqual(
    rememberedLibraries(
      ["scikit-learn", "optuna"],
      ["xgboost", "shap", "h2o", "tpot"],
    ),
    ["xgboost", "shap"],
  );
});

test("statistical subgroups do not extend Bayesian preset memory to unrelated methods", () => {
  const { rememberedLibraries } = require("../out/presetStore");
  assert.deepEqual(
    rememberedLibraries(
      ["pymc", "arviz"],
      ["cmdstanpy", "scikit-posthocs", "linearmodels", "pulp"],
    ),
    ["cmdstanpy"],
  );
  assert.deepEqual(
    rememberedLibraries(
      ["statsmodels"],
      ["scikit-posthocs", "pygam", "pymc", "lifelines"],
    ),
    ["scikit-posthocs", "pygam"],
  );
});

test("migrated save options survive subsequent project setup saves", () => {
  const first = safeChoiceValues({ setup: ["format"] });
  assert.deepEqual(first["on-save"], ["format"]);
  const next = safeChoiceValues({ ...first, setup: ["git"] });
  assert.deepEqual(next["on-save"], ["format"]);
});

test("Pydantic capability memory migrates to development choices", () => {
  const result = safeChoiceValues({
    "Python Project Creator — Step 4: Project capabilities": [
      "pydantic",
      "pydantic-settings",
      "quarto",
    ],
    "development-tools": ["ruff"],
  });
  assert.deepEqual(
    result["Python Project Creator — Step 4: Project capabilities"],
    ["quarto"],
  );
  assert.deepEqual(result["development-tools"], [
    "ruff",
    "pydantic",
    "pydantic-settings",
  ]);
});
