const h = require("./helpers/managerHarness.cjs")();
const {
  test,
  assert,
  fs,
  path,
  os,
  Uri,
  loadTemplates,
  loadModules,
  resourceRoot,
  createProjectFiles,
  updateGeneratedProject,
  parseManifest,
  renderPyproject,
} = h;
const {
  selectTemplateLibraries,
  templateLibraries,
} = require("../out/templateSelection");
const { guideIdsForProject } = require("../out/guideContent");
const { renderTemplateExample } = require("../out/templateExample");
const options = (parent, template, more = {}) => ({
  parentUri: Uri.file(parent),
  projectName: "custom-" + template.id,
  packageName: "custom_demo",
  pythonVersion: "3.12",
  projectManager: "uv",
  pythonProvider: "uv",
  template,
  profile: "custom",
  modules: [],
  actions: {
    initializeGit: false,
    installPackages: false,
    openInVscode: false,
  },
  ...more,
});
test("all presets expose inherited libraries, statsmodels and individual ML choices; empty selections remove direct requirements", async () => {
  const templates = await loadTemplates(resourceRoot);
  for (const t of templates) {
    const ids = templateLibraries(t).map((l) => l.id);
    assert.equal(new Set(ids).size, ids.length);
    const empty = selectTemplateLibraries(t, []);
    assert.deepEqual(empty.runtimeDependencies, []);
    assert.deepEqual(empty.devDependencies, []);
    assert.ok(
      guideIdsForProject([], false, "uv", "uv", t.id).includes(
        "template-" + t.id,
      ),
    );
  }
  const ml = templates.find((t) => t.id === "machine-learning");
  for (const id of [
    "scikit-learn",
    "xgboost",
    "lightgbm",
    "catboost",
    "optuna",
    "shap",
  ])
    assert.ok(templateLibraries(ml).some((l) => l.id === id));
  assert.deepEqual(
    selectTemplateLibraries(ml, ["statsmodels"]).runtimeDependencies,
    ["statsmodels"],
  );
  assert.deepEqual(
    selectTemplateLibraries(
      templates.find((t) => t.id === "package"),
      ["twine"],
    ).defaultCapabilityIds,
    ["package-publish"],
  );
  assert.throws(
    () => selectTemplateLibraries(ml, ["unknown"]),
    /Unknown library/,
  );
});
test("all custom template/manager combinations persist selections, examples are opt-in and only use selected dependencies", async () => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-custom-"));
  try {
    for (const t of await loadTemplates(resourceRoot))
      for (const manager of ["uv", "poetry", "pdm", "hatch", "conda"]) {
        const template = selectTemplateLibraries(t, []);
        const o = options(parent, template, {
          projectName: t.id + "-" + manager,
          projectManager: manager,
          pythonProvider: manager === "conda" ? "conda" : "uv",
        });
        const target = await createProjectFiles(o, "3.12.12");
        const manifest = parseManifest(
          await fs.readFile(
            path.join(target.projectPath, ".python-project-creator.json"),
            "utf8",
          ),
        );
        assert.deepEqual(manifest.templateLibraries, []);
        assert.equal(manifest.templateExample, false);
        await assert.rejects(
          fs.stat(path.join(target.projectPath, "examples")),
        );
        const toml = await fs.readFile(
          path.join(target.projectPath, "pyproject.toml"),
          "utf8",
        );
        assert.match(toml, /dependencies = \[\]/);
        const body = renderTemplateExample(o);
        assert.ok(body.split("\n").length < 18);
        assert.ok(!body.includes("import pandas"));
      }
  } finally {
    await fs.rm(parent, { recursive: true, force: true });
  }
});
test("template transitions preserve manual requirements, exact Python, modules and code; repeat update is idempotent", async () => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-transition-"));
  try {
    const ts = await loadTemplates(resourceRoot);
    const initial = options(
      parent,
      selectTemplateLibraries(
        ts.find((t) => t.id === "minimal"),
        [],
      ),
    );
    const target = await createProjectFiles(initial, "3.12.12");
    const root = target.projectPath;
    let manifest = parseManifest(
      await fs.readFile(
        path.join(root, ".python-project-creator.json"),
        "utf8",
      ),
    );
    const source = path.join(root, "src/custom_demo/custom.py");
    await fs.writeFile(source, "print(99)\n");
    const toml = path.join(root, "pyproject.toml");
    await fs.writeFile(
      toml,
      (await fs.readFile(toml, "utf8")).replace(
        "dependencies = []",
        'dependencies = ["httpx>=0.27"] # manual',
      ),
    );
    for (const id of [
      "machine-learning",
      "bayesian-marketing",
      "package",
      "minimal",
    ]) {
      const base = ts.find((t) => t.id === id);
      const libraries =
        id === "machine-learning"
          ? ["scikit-learn", "statsmodels"]
          : id === "bayesian-marketing"
            ? ["pymc"]
            : id === "package"
              ? ["build"]
              : [];
      const o = {
        ...initial,
        template: selectTemplateLibraries(base, libraries),
        actions: { ...initial.actions, generateExample: true },
      };
      await updateGeneratedProject(target, manifest, o, [], undefined, false);
      const once = await fs.readFile(toml, "utf8");
      assert.match(once, /"httpx>=0.27"[\s\S]*# manual/);
      assert.equal(await fs.readFile(source, "utf8"), "print(99)\n");
      assert.equal(
        await fs.readFile(path.join(root, ".python-version"), "utf8"),
        "3.12.12\n",
      );
      manifest = parseManifest(
        await fs.readFile(
          path.join(root, ".python-project-creator.json"),
          "utf8",
        ),
      );
      assert.equal(manifest.templateId, id);
      assert.deepEqual(
        [...manifest.templateLibraries].sort(),
        [...o.template.selectedLibraryIds].sort(),
      );
      const example = path.join(
        root,
        "examples",
        id.replaceAll("-", "_") + ".py",
      );
      await fs.writeFile(example, "# user example\n");
      await updateGeneratedProject(target, manifest, o, [], undefined, false);
      assert.equal(await fs.readFile(example, "utf8"), "# user example\n");
      assert.equal(await fs.readFile(toml, "utf8"), once);
    }
    assert.match(await fs.readFile(toml, "utf8"), /scikit-learn/); // intentionally additive
  } finally {
    await fs.rm(parent, { recursive: true, force: true });
  }
});
test("malformed new manifest selections fail closed and old manifests remain valid", () => {
  for (const extra of [
    { templateLibraries: "pandas" },
    { templateLibraries: ["pandas", "pandas"] },
    { templateExample: "yes" },
  ])
    assert.throws(() =>
      parseManifest(JSON.stringify({ ...h.sample, ...extra })),
    );
  assert.equal(parseManifest(JSON.stringify(h.sample)).templateId, "minimal");
});

test("ordinary Add Modules does not re-add manually removed template requirements; explicit same-template update does", async () => {
  const parent = await fs.mkdtemp(
    path.join(os.tmpdir(), "ppc-template-explicit-"),
  );
  try {
    const templates = await loadTemplates(resourceRoot),
      modules = await loadModules(resourceRoot);
    const o = options(
      parent,
      selectTemplateLibraries(
        templates.find((t) => t.id === "data-science"),
        ["pandas"],
      ),
    );
    const target = await createProjectFiles(o, "3.12.12");
    const manifest = parseManifest(
      await fs.readFile(
        path.join(target.projectPath, ".python-project-creator.json"),
        "utf8",
      ),
    );
    const file = path.join(target.projectPath, "pyproject.toml");
    await fs.writeFile(
      file,
      (await fs.readFile(file, "utf8")).replace(/\s*"pandas",?\s*/, ""),
    );
    const updated = { ...o, modules: modules.filter((m) => m.id === "ruff") };
    await updateGeneratedProject(
      target,
      manifest,
      updated,
      ["ruff"],
      undefined,
      false,
    );
    assert.ok(
      !h
        .readTomlStringArray(
          await fs.readFile(file, "utf8"),
          "project",
          "dependencies",
        )
        .includes("pandas"),
    );
    await updateGeneratedProject(
      target,
      manifest,
      { ...updated, templateUpdate: true },
      [],
      undefined,
      false,
    );
    assert.ok(
      h
        .readTomlStringArray(
          await fs.readFile(file, "utf8"),
          "project",
          "dependencies",
        )
        .includes("pandas"),
    );
  } finally {
    await fs.rm(parent, { recursive: true, force: true });
  }
});

test("change-template wizard preserves the recorded environment and cancels without changing files", async () => {
  const parent = await fs.mkdtemp(
    path.join(os.tmpdir(), "ppc-template-wizard-"),
  );
  try {
    const templates = await loadTemplates(resourceRoot),
      modules = await loadModules(resourceRoot);
    const original = options(
      parent,
      selectTemplateLibraries(
        templates.find((t) => t.id === "minimal"),
        [],
      ),
    );
    const target = await createProjectFiles(original, "3.12.12");
    const manifestPath = path.join(
      target.projectPath,
      ".python-project-creator.json",
    );
    const before = await fs.readFile(manifestPath, "utf8");
    h.mockVscode.workspace.workspaceFolders = [
      { uri: target.projectUri, name: "demo" },
    ];
    const { runModuleAdditionWizard } = require("../out/moduleAdditionWizard");
    h.mockVscode.window.showQuickPick = async (items, o) =>
      o.canPickMany
        ? items.filter((i) => i.picked)
        : o.title.includes("Project preset")
          ? items.find((i) => i.template?.id === "data-science")
          : items[0];
    h.mockVscode.window.showInformationMessage = async (message) => {
      assert.match(message, /existing dependencies/);
      return "Add without package install";
    };
    const request = await runModuleAdditionWizard(templates, modules, true);
    assert.equal(request.options.templateUpdate, true);
    assert.equal(request.options.template.id, "data-science");
    assert.equal(request.options.pythonVersion, "3.12");
    assert.equal(request.manifest.pythonResolved, "3.12.12");
    assert.equal(request.options.projectManager, "uv");
    assert.equal(request.options.actions.installPackages, false);
    assert.equal(request.options.actions.generateExample, false);
    assert.deepEqual(request.addedModuleIds, [
      "excel-openpyxl",
      "arrow-parquet",
      "plot-matplotlib",
      "plot-seaborn",
      "plot-plotly",
      "jupyter",
      "quarto",
      "sqlalchemy",
    ]);
    assert.equal(await fs.readFile(manifestPath, "utf8"), before);
    h.mockVscode.window.showQuickPick = async () => undefined;
    assert.equal(
      await runModuleAdditionWizard(templates, modules, true),
      undefined,
    );
    assert.equal(await fs.readFile(manifestPath, "utf8"), before);
  } finally {
    await fs.rm(parent, { recursive: true, force: true });
  }
});
