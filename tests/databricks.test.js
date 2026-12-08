const h = require("./helpers/managerHarness.cjs")();
const {
  test,
  assert,
  fs,
  path,
  os,
  Uri,
  loadModules,
  loadTemplates,
  resourceRoot,
  resolveModuleDependencies,
  createProjectFiles,
  updateGeneratedProject,
  parseManifest,
  mockVscode,
  output,
} = h;
const { withVscode } = require("./helpers/vscode.cjs");
const { parse } = require("yaml");
const { ProjectFilePlan } = require("../out/filePlan");
const {
  planDatabricksFiles,
  renderDatabricksConfig,
  defaultDatabricksOptions,
  validateWorkspaceHost,
} = require("../out/databricksFiles");
const { configureDatabricksCommand } = withVscode(mockVscode, () =>
  require("../out/databricksCommand"),
);
const channel = { ...output, show() {} };
async function fixture(t) {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-databricks-"));
  t.after(() => fs.rm(parent, { recursive: true, force: true }));
  const [modules, templates] = await Promise.all([
    loadModules(resourceRoot),
    loadTemplates(resourceRoot),
  ]);
  return {
    parent,
    modules,
    options: {
      parentUri: Uri.file(parent),
      projectName: "company-project-02",
      packageName: "company_project_02",
      pythonVersion: "3.11",
      projectManager: "uv",
      pythonProvider: "uv",
      template: templates.find((t) => t.id === "minimal"),
      profile: "custom",
      modules: [],
      actions: {
        initializeGit: false,
        installPackages: false,
        openInVscode: false,
      },
    },
  };
}
function mockCommand(t, root, name = "Company") {
  const window = { ...mockVscode.window },
    folders = mockVscode.workspace.workspaceFolders,
    trusted = mockVscode.workspace.isTrusted;
  t.after(() => {
    Object.assign(mockVscode.window, window);
    mockVscode.workspace.workspaceFolders = folders;
    mockVscode.workspace.isTrusted = trusted;
  });
  mockVscode.workspace.workspaceFolders = [{ name, uri: Uri.file(root) }];
  mockVscode.workspace.isTrusted = true;
  mockVscode.window.showQuickPick = async (items) => items[0];
  mockVscode.window.showInputBox = async (options) => options.value;
  mockVscode.window.showInformationMessage = async () => undefined;
}
test("Databricks config uses final names, dev target, optional HTTPS host and local exclusions", () => {
  const opts = {
    ...defaultDatabricksOptions("final-project-02"),
    workspaceHost: "https://example.azuredatabricks.net",
    extraExcludes: ["private/**"],
  };
  const config = parse(renderDatabricksConfig(opts));
  assert.equal(config.bundle.name, "final-project-02");
  assert.equal(config.targets.dev.mode, "development");
  assert.equal(config.targets.dev.default, true);
  assert.equal(config.targets.dev.workspace.host, opts.workspaceHost);
  assert.equal(
    defaultDatabricksOptions("\u{1f4c1} Company repo").bundleName,
    "Company-repo",
  );
  assert.equal(
    defaultDatabricksOptions("\u{1f4c1}").bundleName,
    "python-project",
  );
  for (const p of [
    ".venv/**",
    ".conda/**",
    ".databricks/**",
    "data/**",
    ".env.*",
    "private/**",
  ])
    assert.ok(config.sync.exclude.includes(p));
  assert.equal(
    parse(renderDatabricksConfig(defaultDatabricksOptions("demo"))).targets.dev
      .workspace,
    undefined,
  );
  for (const host of [
    "http://example.com",
    "https://token@example.com",
    "https://example.com/?token=secret",
    "https://example.com/path",
  ])
    assert.ok(validateWorkspaceHost(host));
  assert.throws(() =>
    renderDatabricksConfig({ ...opts, bundleName: "../bad" }),
  );
});
test("Databricks is opt-in: ordinary new projects have no bundle, notebook, settings or guide", async (t) => {
  const { options } = await fixture(t),
    target = await createProjectFiles(options, "3.11.15");
  for (const p of [
    "databricks.yml",
    "notebooks/databricks_start.ipynb",
    "docs/guides/capabilities/databricks.md",
  ])
    await assert.rejects(fs.access(path.join(target.projectPath, p)));
  assert.doesNotMatch(
    await fs.readFile(
      path.join(target.projectPath, ".vscode/settings.json"),
      "utf8",
    ),
    /databricks/,
  );
});
test("Databricks generates indexed notebook/code/tests without SDK dependencies for five managers", async (t) => {
  const { options, modules } = await fixture(t);
  const selected = resolveModuleDependencies(["databricks"], modules);
  assert.deepEqual(
    selected.flatMap((m) => [...m.runtimeDependencies, ...m.devDependencies]),
    [],
  );
  for (const manager of ["uv", "poetry", "pdm", "hatch", "conda"]) {
    const o = {
      ...options,
      projectName: options.projectName + manager,
      projectManager: manager,
      pythonProvider: manager === "conda" ? "conda" : "uv",
      modules: selected,
      databricks: {
        ...defaultDatabricksOptions(options.projectName + manager),
        examples: true,
      },
    };
    const target = await createProjectFiles(o, "3.11.15"),
      read = (p) => fs.readFile(path.join(target.projectPath, p), "utf8");
    assert.equal(
      parse(await read("databricks.yml")).bundle.name,
      o.projectName,
    );
    const nb = JSON.parse(await read("notebooks/databricks_start.ipynb"));
    assert.match(
      nb.cells[1].source.join(""),
      /install --no-deps --force-reinstall/,
    );
    assert.match(nb.cells[1].source.join(""), /wheels/);
    assert.equal(nb.nbformat, 4);
    assert.equal(nb.cells[1].execution_count, null);
    assert.deepEqual(nb.cells[1].outputs, []);
    assert.match(
      nb.cells[1].source.join(""),
      /company_project_02.databricks_example/,
    );
    assert.match(await read("tests/test_databricks_example.py"), /assertEqual/);
    assert.match(
      await read("docs/guides/README.md"),
      /capabilities\/databricks.md/,
    );
    assert.match(await read("README.md"), /databricks.yml/);
    assert.equal(
      JSON.parse(await read(".vscode/settings.json"))[
        "databricks.python.environmentSetup"
      ],
      "manual",
    );
    assert.ok(
      parseManifest(
        await read(".python-project-creator.json"),
      ).modules.includes("databricks"),
    );
  }
});
test("Databricks preserves company YAML/settings and modified example sets idempotently", async (t) => {
  const { parent } = await fixture(t),
    root = Uri.file(parent);
  const yaml =
    "# Company policy\nbundle: {name: corporate}\ninclude: [resources/*.yml]\ntargets: {staging: {default: true}}\nsync: {exclude: [private/**]}\n";
  await fs.writeFile(path.join(parent, "databricks.yml"), yaml);
  await fs.mkdir(path.join(parent, ".vscode"));
  const settings =
    '// policy\n{"databricks.python.environmentSetup":"automatic","editor.fontSize":19}';
  await fs.writeFile(path.join(parent, ".vscode/settings.json"), settings);
  await fs.mkdir(path.join(parent, "notebooks"));
  await fs.writeFile(
    path.join(parent, "notebooks/databricks_start.ipynb"),
    "manual notebook",
  );
  for (let n = 0; n < 2; n++) {
    const plan = new ProjectFilePlan(),
      result = await planDatabricksFiles(
        root,
        "demo",
        "demo",
        { ...defaultDatabricksOptions("demo"), examples: true },
        plan,
      );
    assert.equal(result.preservedBundle, true);
    assert.equal(result.examplesWritten, false);
    await plan.apply();
  }
  assert.equal(
    await fs.readFile(path.join(parent, "databricks.yml"), "utf8"),
    yaml,
  );
  assert.equal(
    await fs.readFile(path.join(parent, ".vscode/settings.json"), "utf8"),
    settings,
  );
  await assert.rejects(
    fs.access(path.join(parent, "src/demo/databricks_example.py")),
  );
  assert.equal(
    (await fs.readFile(path.join(parent, ".gitignore"), "utf8")).match(
      /\.databricks\//g,
    ).length,
    1,
  );
});
test("invalid bundle or JSONC fails before any configuration writes", async (t) => {
  const { parent } = await fixture(t),
    root = Uri.file(parent);
  await fs.writeFile(path.join(parent, "databricks.yml"), "bundle: [broken");
  await assert.rejects(
    planDatabricksFiles(root, "demo", "demo", undefined, new ProjectFilePlan()),
    /invalid YAML/,
  );
  assert.deepEqual(await fs.readdir(parent), ["databricks.yml"]);
  await fs.rm(path.join(parent, "databricks.yml"));
  await fs.mkdir(path.join(parent, ".vscode"));
  await fs.writeFile(path.join(parent, ".vscode/settings.json"), "{broken}");
  await assert.rejects(
    planDatabricksFiles(root, "demo", "demo", undefined, new ProjectFilePlan()),
    /Invalid JSONC/,
  );
  await assert.rejects(fs.access(path.join(parent, "databricks.yml")));
});
test("Add Modules preserves bundle, exact Python pin and lockfile", async (t) => {
  const { options, modules } = await fixture(t),
    target = await createProjectFiles(options, "3.11.15"),
    root = target.projectPath;
  const manifest = parseManifest(
    await fs.readFile(path.join(root, ".python-project-creator.json"), "utf8"),
  );
  const bundle =
    "# preserved\nbundle: {name: company}\ntargets: {dev: {default: true}}\n";
  await fs.writeFile(path.join(root, "databricks.yml"), bundle);
  await fs.writeFile(path.join(root, "uv.lock"), "user lock");
  await updateGeneratedProject(
    target,
    manifest,
    { ...options, modules: resolveModuleDependencies(["databricks"], modules) },
    ["databricks"],
    undefined,
    false,
  );
  assert.equal(
    await fs.readFile(path.join(root, "databricks.yml"), "utf8"),
    bundle,
  );
  assert.equal(
    await fs.readFile(path.join(root, "uv.lock"), "utf8"),
    "user lock",
  );
  assert.equal(
    await fs.readFile(path.join(root, ".python-version"), "utf8"),
    "3.11.15\n",
  );
});
test("Configure Databricks supports company folders without adoption and cancellation writes nothing", async (t) => {
  const { parent } = await fixture(t);
  mockCommand(t, parent);
  mockVscode.window.showQuickPick = async () => undefined;
  await configureDatabricksCommand(channel);
  assert.deepEqual(await fs.readdir(parent), []);
  await fs.writeFile(
    path.join(parent, "pyproject.toml"),
    "# company's configuration\n",
  );
  mockVscode.window.showQuickPick = async (items) => items[0];
  for (let n = 0; n < 2; n++) await configureDatabricksCommand(channel);
  assert.equal(
    await fs.readFile(path.join(parent, "pyproject.toml"), "utf8"),
    "# company's configuration\n",
  );
  for (const p of [".python-project-creator.json", ".python-version", ".venv"])
    await assert.rejects(fs.access(path.join(parent, p)));
  assert.equal(
    parse(await fs.readFile(path.join(parent, "databricks.yml"), "utf8")).bundle
      .name,
    "Company",
  );
  assert.equal(
    (await fs.readFile(path.join(parent, "README.md"), "utf8")).match(
      /## Databricks/g,
    ).length,
    1,
  );
});
test("Databricks wizard uses final name, skips existing bundle inputs and honors cancellation", async (t) => {
  const { parent } = await fixture(t);
  mockCommand(t, parent);
  const { chooseDatabricksOptions } = require("../out/databricksWizard"),
    inputs = [];
  mockVscode.window.showInputBox = async (o) => {
    inputs.push(o);
    return o.value;
  };
  const result = await chooseDatabricksOptions("final-project-27", true);
  assert.equal(result.bundleName, "final-project-27");
  assert.equal(result.examples, true);
  assert.equal(result.workspaceHost, undefined);
  assert.equal(inputs.length, 2);
  inputs.length = 0;
  assert.equal(
    (await chooseDatabricksOptions("company", false, true)).examples,
    false,
  );
  assert.equal(inputs.length, 0);
  mockVscode.window.showInputBox = async () => undefined;
  assert.equal(await chooseDatabricksOptions("cancel", true), undefined);
});
test("Configure Databricks registers creator capability, preserves edited guide and blocks untrusted writes", async (t) => {
  const { options } = await fixture(t),
    target = await createProjectFiles(options, "3.11.15"),
    root = target.projectPath;
  mockCommand(t, root, options.projectName);
  const manifestPath = path.join(root, ".python-project-creator.json"),
    before = JSON.parse(await fs.readFile(manifestPath, "utf8"));
  mockVscode.workspace.isTrusted = false;
  await configureDatabricksCommand(channel);
  await assert.rejects(fs.access(path.join(root, "databricks.yml")));
  mockVscode.workspace.isTrusted = true;
  await configureDatabricksCommand(channel);
  const after = JSON.parse(await fs.readFile(manifestPath, "utf8"));
  assert.deepEqual({ ...after, modules: [] }, before);
  assert.deepEqual(after.modules, ["databricks"]);
  const guide = path.join(root, "docs/guides/capabilities/databricks.md");
  await fs.appendFile(guide, "\nCompany note.\n");
  await configureDatabricksCommand(channel);
  assert.match(await fs.readFile(guide, "utf8"), /Company note/);
});
