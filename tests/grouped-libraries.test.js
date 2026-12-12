const h = require("./helpers/managerHarness.cjs")();
const {
  test,
  assert,
  loadTemplates,
  loadModules,
  resourceRoot,
  fs,
  path,
  os,
  Uri,
  createProjectFiles,
  updateGeneratedProject,
  parseManifest,
  mockVscode,
} = h;
const {
  libraryCatalog,
  libraryGroups,
  libraryModuleIds,
} = require("../out/libraryCatalog");
const {
  chooseTemplateWithLibraries,
  selectTemplateLibraries,
  templateLibraries,
} = require("../out/templateSelection");

test("application catalog assigns each package exactly once and every preset default is registered", async () => {
  const groups = new Set(libraryGroups.map((g) => g.id));
  assert.equal(
    new Set(libraryCatalog.map((lib) => lib.id)).size,
    libraryCatalog.length,
  );
  for (const lib of libraryCatalog) {
    assert.ok(groups.has(lib.group));
    assert.ok(lib.detail.length > 15);
  }
  assert.equal(
    libraryCatalog.find((lib) => lib.id === "statsmodels").group,
    "statistics",
  );
  assert.equal(
    libraryCatalog.find((lib) => lib.id === "scipy").group,
    "wrangling",
  );
  assert.equal(
    libraryCatalog.find((lib) => lib.id === "polars").group,
    "wrangling",
  );
  for (const id of ["pycaret", "flaml", "tpot", "autogluon-tabular"])
    assert.equal(libraryCatalog.find((lib) => lib.id === id).group, "automl");
  const templates = await loadTemplates(resourceRoot);
  for (const t of templates)
    for (const lib of templateLibraries(t))
      assert.ok(libraryCatalog.some((c) => c.id === lib.id));
  assert.ok(
    !templateLibraries(templates.find((t) => t.id === "machine-learning")).some(
      (lib) => lib.id === "pycaret",
    ),
  );
  assert.ok(
    templateLibraries(templates.find((t) => t.id === "automl")).some(
      (lib) => lib.id === "pycaret",
    ),
  );
  assert.equal(
    templates.find((t) => t.id === "bayesian-marketing").label,
    "Bayesian Marketing",
  );
});
test("preset stage preselects the subsequent full application catalog and permits libraries from any other group", async () => {
  const templates = await loadTemplates(resourceRoot);
  for (const preset of templates.filter((t) =>
    require("../out/templateCatalog").visiblePresetIds.includes(t.id),
  )) {
    const titles = [];
    const expected = ["data-science", "econometrics"].includes(preset.id)
      ? preset
      : require("../out/presetVariants").applyPresetVariant(
          templates,
          preset.id,
        );
    mockVscode.window.showQuickPick = async (items, o) => {
      titles.push(o.title);
      if (!o.canPickMany)
        return o.title.includes("Project preset")
          ? items.find((i) => i.choice?.family === preset.id)
          : items[0];
      assert.deepEqual(
        items
          .filter((i) => i.picked)
          .map((i) => i.id)
          .sort(),
        templateLibraries(expected)
          .filter((lib) => !lib.capabilityId)
          .map((lib) => lib.id)
          .sort(),
      );
      assert.ok(items.some((i) => i.id === "polars"));
      assert.ok(items.some((i) => i.id === "statsmodels"));
      return items.filter((i) => i.picked || i.id === "polars");
    };
    const selected = await chooseTemplateWithLibraries(templates);
    assert.equal(selected.id, expected.id);
    assert.ok(selected.runtimeDependencies.includes("polars"));
    assert.match(titles[0], /Step 2:.*preset/);
    assert.match(titles[1], /Step 3: Libraries/);
  }
});
test("keeping a preset restores custom choices, switching presets resets defaults, either-stage cancellation writes nothing", async () => {
  const templates = await loadTemplates(resourceRoot);
  let destination = "minimal";
  let wanted = ["polars"];
  mockVscode.window.showQuickPick = async (items, o) => {
    if (!o.canPickMany)
      return items.find((i) => i.template?.id === destination);
    assert.deepEqual(
      items
        .filter((i) => i.picked)
        .map((i) => i.id)
        .sort(),
      wanted
        .filter(
          (id) => !libraryCatalog.find((lib) => lib.id === id).capabilityId,
        )
        .sort(),
    );
    return items.filter((i) => i.picked);
  };
  assert.deepEqual(
    (await chooseTemplateWithLibraries(templates, "minimal", ["polars"]))
      .selectedLibraryIds,
    ["polars"],
  );
  destination = "automl";
  wanted = templateLibraries(templates.find((t) => t.id === "automl")).map(
    (lib) => lib.id,
  );
  assert.equal(
    (await chooseTemplateWithLibraries(templates, "minimal", ["polars"])).id,
    "automl",
  );
  mockVscode.window.showQuickPick = async () => undefined;
  assert.equal(await chooseTemplateWithLibraries(templates), undefined);
  mockVscode.window.showQuickPick = async (items, o) =>
    o.canPickMany ? undefined : items[0];
  assert.equal(await chooseTemplateWithLibraries(templates), undefined);
});
test("cross-preset selections persist, restore on module addition and include SQLAlchemy guide without duplicate requirements", async () => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-grouped-"));
  try {
    const templates = await loadTemplates(resourceRoot),
      modules = await loadModules(resourceRoot);
    const template = selectTemplateLibraries(
      templates.find((t) => t.id === "minimal"),
      ["polars", "statsmodels", "sqlalchemy", "twine"],
    );
    const o = {
      parentUri: Uri.file(parent),
      projectName: "grouped",
      packageName: "grouped",
      pythonVersion: "3.12",
      projectManager: "uv",
      pythonProvider: "uv",
      template,
      profile: "custom",
      modules: h.resolveModuleDependencies(
        template.defaultCapabilityIds,
        modules,
      ),
      actions: {
        initializeGit: false,
        installPackages: false,
        openInVscode: false,
      },
    };
    const target = await createProjectFiles(o, "3.12.13");
    const root = target.projectPath;
    let manifest = parseManifest(
      await fs.readFile(
        path.join(root, ".python-project-creator.json"),
        "utf8",
      ),
    );
    assert.deepEqual(manifest.modules, ["package-publish", "sqlalchemy"]);
    assert.match(
      await fs.readFile(
        path.join(root, "docs/guides/project/libraries.md"),
        "utf8",
      ),
      /\*\*Polars\*\* — selected direct requirement/,
    );
    assert.match(
      await fs.readFile(
        path.join(root, "docs/guides/capabilities/sqlalchemy.md"),
        "utf8",
      ),
      /SQLAlchemy/,
    );
    const ruff = modules.find((m) => m.id === "ruff");
    const restored = selectTemplateLibraries(
      templates.find((t) => t.id === manifest.templateId),
      manifest.templateLibraries,
    );
    await updateGeneratedProject(
      target,
      manifest,
      { ...o, template: restored, modules: [...o.modules, ruff] },
      ["ruff"],
      undefined,
      false,
    );
    const deps = h.readTomlStringArray(
      await fs.readFile(path.join(root, "pyproject.toml"), "utf8"),
      "project",
      "dependencies",
    );
    assert.equal(deps.filter((d) => d === "sqlalchemy").length, 1);
    assert.ok(deps.includes("polars"));
    assert.ok(deps.includes("statsmodels"));
    await assert.rejects(fs.stat(path.join(root, "examples")));
  } finally {
    await fs.rm(parent, { recursive: true, force: true });
  }
});

test("new-project wizard bridges SQLAlchemy library choice once and places preset/library stages before Python setup", async () => {
  const templates = await loadTemplates(resourceRoot),
    modules = await loadModules(resourceRoot);
  const parent = await fs.mkdtemp(
    path.join(os.tmpdir(), "ppc-grouped-wizard-"),
  );
  try {
    const titles = [];
    mockVscode.workspace.getConfiguration = () => ({
      get: (_key, fallback) => fallback,
    });
    mockVscode.workspace.fs.readDirectory = async () => [];
    mockVscode.window.showOpenDialog = async () => [Uri.file(parent)];
    mockVscode.window.showQuickPick = async (items, o) => {
      titles.push(o.title);
      if (o.title.includes("Project preset"))
        return items.find((i) => i.template?.id === "minimal");
      if (o.title.includes("Libraries by application")) return [];
      if (o.title.includes("Project capabilities")) {
        assert.ok(items.some((i) => i.module?.id === "sqlalchemy"));
        return items.filter((i) => i.module?.id === "sqlalchemy");
      }
      if (o.canPickMany) return [];
      if (
        o.title.includes("Python manager") ||
        o.title.includes("Project manager")
      )
        return items.find((i) => i.id === "uv");
      if (o.title.includes("Development tooling"))
        return items.find((i) => i.profile === "quick");
      throw Error(o.title);
    };
    mockVscode.window.showInputBox = async (o) =>
      o.title.includes("Python version") ? "3.12" : "grouped-wizard";
    const result = await h.runProjectWizard(
      {
        subscriptions: [],
        globalState: {
          get: (_key, fallback) => fallback,
          update: async () => {},
        },
      },
      templates,
      modules,
    );
    assert.equal(result.template.id, "minimal");
    assert.deepEqual(result.template.selectedLibraryIds, []);
    assert.equal(result.modules.filter((m) => m.id === "sqlalchemy").length, 1);
    assert.ok(
      titles.findIndex((t) => t.includes("Step 2:")) <
        titles.findIndex((t) => t.includes("Step 3:")),
    );
    assert.ok(
      titles.findIndex((t) => t.includes("Step 3:")) <
        titles.findIndex((t) => t.includes("Step 4:")),
    );
    assert.equal(result.actions.generateExample, false);
  } finally {
    await fs.rm(parent, { recursive: true, force: true });
  }
});

test("ML preset retains its existing libraries and Bayesian packages have their own logical group", async () => {
  const templates = await loadTemplates(resourceRoot);
  const ids = new Set(
    templateLibraries(templates.find((t) => t.id === "machine-learning")).map(
      (lib) => lib.id,
    ),
  );
  for (const id of [
    "scikit-learn",
    "xgboost",
    "lightgbm",
    "catboost",
    "optuna",
    "shap",
    "tensorboard",
  ])
    assert.ok(ids.has(id), id);
  assert.ok(!ids.has("imbalanced-learn"));
  for (const id of ["statsmodels", "pymc", "arviz", "pymc-marketing"])
    assert.equal(
      libraryCatalog.find((lib) => lib.id === id).group,
      id === "statsmodels" ? "statistics" : "bayesian",
    );
  assert.ok(ids.has("mlflow"));
  assert.equal(
    libraryCatalog.find((lib) => lib.id === "shap").group,
    "ml-tools",
  );
});

test("Step 2 exposes nine application presets in four stable groups and keeps legacy projects readable", async () => {
  const templates = await loadTemplates(resourceRoot);
  const { choosePreset } = require("../out/templateSelection");
  const { visiblePresetIds } = require("../out/templateCatalog");
  let rows;
  mockVscode.window.showQuickPick = async (items) => {
    rows = items;
    return items.find((item) => item.picked);
  };
  const current = await choosePreset(templates, "data-science");
  assert.equal(current.label, "Data Analysis");
  assert.deepEqual(
    rows.filter((item) => item.kind === -1).map((item) => item.label),
    ["Custom selection", "Data analysis", "Modelling", "Generative AI"],
  );
  assert.deepEqual(
    rows.filter((item) => item.template).map((item) => item.choice.family),
    visiblePresetIds,
  );
  assert.equal(visiblePresetIds.length, 9);
  assert.ok(
    !rows.some((item) =>
      ["package", "deep-learning-pytorch", "deep-learning-keras"].includes(
        item.template?.id,
      ),
    ),
  );
  for (const row of rows.filter((item) => item.template)) {
    assert.match(row.detail, /Libraries:/);
    assert.match(row.detail, /Capabilities:/);
    assert.match(row.detail, /^Libraries:/);
  }
  await choosePreset(templates, "package", true);
  assert.ok(
    rows.some((item) => item.template?.id === "package" && item.picked),
  );
  assert.equal(rows.filter((item) => item.template).length, 10);
  const dl = templates.find((t) => t.id === "deep-learning");
  assert.ok(!dl.runtimeDependencies.includes("torch"));
  assert.ok(!dl.runtimeDependencies.includes("tensorflow"));
  for (const id of ["package", "deep-learning-pytorch", "deep-learning-keras"])
    assert.ok(templates.some((t) => t.id === id));
});

test("curated statistical catalog omits alternatives and includes survival, GAM and imbalanced learning", () => {
  const { libraryCatalog, libraryGroups } = require("../out/libraryCatalog");
  const ids = new Set(libraryCatalog.map((lib) => lib.id));
  for (const id of [
    "pingouin",
    "distfit",
    "fitter",
    "bambi",
    "numpyro",
    "pyfixest",
    "pyomo",
    "highspy",
    "optbinning",
  ]) {
    assert.ok(!ids.has(id), id);
  }
  assert.ok(!libraryGroups.some((group) => group.id === "probability"));
  for (const [id, group] of [
    ["pygam", "statistics"],
    ["scikit-survival", "survival"],
    ["imbalanced-learn", "ml-tools"],
  ]) {
    assert.equal(libraryCatalog.find((lib) => lib.id === id)?.group, group);
  }
});
