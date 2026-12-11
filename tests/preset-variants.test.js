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
  parseManifest,
  updateGeneratedProject,
} = h;
const {
  presetVariants,
  applyPresetVariant,
  validPresetVariant,
  presetFamilyId,
} = require("../out/presetVariants");
const {
  selectTemplateLibraries,
  templateLibraries,
} = require("../out/templateSelection");
test("every preset variant has known direct requirements and separates engines/frameworks", async () => {
  const ts = await loadTemplates(resourceRoot);
  for (const [family, variants] of Object.entries(presetVariants))
    for (const variant of variants) {
      const t = applyPresetVariant(ts, family, variant.id);
      assert.equal(t.presetVariantId, variant.id);
      assert.ok(validPresetVariant(t.id, variant.id));
      assert.equal(presetFamilyId(t.id), family);
      assert.ok(templateLibraries(t).length);
    }
  assert.equal(validPresetVariant("constructor", "x"), false);
  assert.equal(validPresetVariant("bayesian-marketing", "bayesian"), false);
  for (const engine of ["h2o", "flaml", "tpot", "autogluon-tabular"]) {
    const t = applyPresetVariant(ts, "automl", engine);
    assert.ok(
      t.runtimeDependencies.some(
        (req) => require("../out/tomlDocument").dependencyName(req) === engine,
      ),
    );
    assert.ok(!t.runtimeDependencies.some((req) => req.startsWith("pycaret")));
  }
  for (const id of ["pytorch", "tensorflow", "keras", "jax"]) {
    const t = applyPresetVariant(ts, "deep-learning", id);
    const selected = templateLibraries(t).map((lib) => lib.id);
    assert.equal(
      selected.filter((name) =>
        ["torch", "tensorflow", "keras", "jax"].includes(name),
      ).length,
      1,
    );
  }
  const all = applyPresetVariant(ts, "machine-learning", "all");
  assert.deepEqual(
    all.runtimeDependencies,
    ts.find((t) => t.id === "machine-learning").runtimeDependencies,
  );
});
test("variant identity survives generation and additive updates for all managers without overriding manual pins", async () => {
  const ts = await loadTemplates(resourceRoot),
    mods = await loadModules(resourceRoot);
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-variants-"));
  try {
    for (const manager of ["uv", "poetry", "pdm", "hatch", "conda"]) {
      const initial = applyPresetVariant(ts, "data-science", "polars");
      const template = selectTemplateLibraries(
        initial,
        templateLibraries(initial).map((lib) => lib.id),
      );
      const options = {
        parentUri: Uri.file(parent),
        projectName: "variant-" + manager,
        packageName: "variant_demo",
        pythonVersion: "3.12",
        projectManager: manager,
        pythonProvider: manager === "conda" ? "conda" : "uv",
        template,
        profile: "custom",
        modules: h.resolveModuleDependencies(
          template.defaultCapabilityIds ?? [],
          mods,
        ),
        actions: {
          initializeGit: false,
          installPackages: false,
          openInVscode: false,
        },
      };
      const target = await createProjectFiles(options, "3.12.13");
      const file = path.join(
        target.projectPath,
        ".python-project-creator.json",
      );
      const manifest = parseManifest(await fs.readFile(file, "utf8"));
      assert.equal(manifest.presetVariantId, "polars");
      assert.ok(manifest.templateLibraries.includes("polars"));
      assert.ok(!manifest.templateLibraries.includes("pandas"));
      const toml = path.join(target.projectPath, "pyproject.toml");
      let text = await fs.readFile(toml, "utf8");
      text = text.replace('"polars"', '"polars>=1"');
      await fs.writeFile(toml, text);
      await updateGeneratedProject(
        target,
        manifest,
        { ...options, templateUpdate: true },
        [],
        undefined,
        false,
      );
      assert.equal(await fs.readFile(toml, "utf8"), text);
      assert.equal(
        parseManifest(await fs.readFile(file, "utf8")).presetVariantId,
        "polars",
      );
      const invalid = { ...manifest, presetVariantId: "h2o" };
      assert.throws(() => parseManifest(JSON.stringify(invalid)), /invalid/);
    }
  } finally {
    await fs.rm(parent, { recursive: true, force: true });
  }
});

test("multi-model variant encodings validate, preserve empty selection and generate compatible manifests", async () => {
  const {
    encodeMlModels,
    decodeMlModels,
    validFamilyVariant,
  } = require("../out/presetVariants");
  assert.equal(
    encodeMlModels(["xgboost", "scikit-learn"]),
    "models:scikit-learn,xgboost",
  );
  assert.deepEqual(decodeMlModels("models:"), []);
  assert.ok(validFamilyVariant("machine-learning", "models:"));
  assert.equal(validFamilyVariant("machine-learning", "models:invalid"), false);
  assert.equal(validPresetVariant("data-science", "models:xgboost"), false);
  const ts = await loadTemplates(resourceRoot),
    parent = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-ml-multi-"));
  try {
    for (const encoded of ["models:scikit-learn,xgboost", "models:"]) {
      const raw = applyPresetVariant(ts, "machine-learning", encoded);
      const template = selectTemplateLibraries(
        raw,
        templateLibraries(raw).map((lib) => lib.id),
      );
      const options = {
        parentUri: Uri.file(parent),
        projectName: encoded.endsWith(":") ? "ml-empty" : "ml-subset",
        packageName: "ml_demo",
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
      };
      const target = await createProjectFiles(options, "3.12.13");
      const manifest = parseManifest(
        await fs.readFile(
          path.join(target.projectPath, ".python-project-creator.json"),
          "utf8",
        ),
      );
      assert.equal(manifest.presetVariantId, encoded);
      assert.ok(!manifest.templateLibraries.includes("catboost"));
      if (encoded.endsWith(":"))
        assert.ok(!manifest.templateLibraries.includes("scikit-learn"));
    }
  } finally {
    await fs.rm(parent, { recursive: true, force: true });
  }
});
