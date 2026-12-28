const {
  test,
  assert,
  fs,
  path,
  os,
  Uri,
  mockVscode,
  loadModules,
  loadTemplates,
  resourceRoot,
  createProjectFiles,
  parseManifest,
  updateGeneratedProject,
  provisionProject,
} = require("./helpers/managerHarness.cjs")();
const providers = require("../out/pythonProviders");
const tooling = require("../out/tooling");
const env = require("../out/projectEnvironments");
const extensions = require("../out/vscodeExtensions");
test("workspace-only creates and updates Databricks files without resolving Python, tools or packages", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-remote-only-"));
  const saved = [
    providers.resolvePython,
    tooling.ensureTool,
    env.createProjectEnvironment,
    extensions.offerRecommendedExtensionInstallation,
  ];
  const forbidden = async () => {
    throw Error("Local runtime must not be used");
  };
  providers.resolvePython =
    tooling.ensureTool =
    env.createProjectEnvironment =
      forbidden;
  extensions.offerRecommendedExtensionInstallation = async () => {};
  try {
    const [modules, templates] = await Promise.all([
      loadModules(resourceRoot),
      loadTemplates(resourceRoot),
    ]);
    const options = {
      localEnvironment: false,
      parentUri: Uri.file(root),
      projectName: "remote-demo",
      packageName: "remote_demo",
      pythonVersion: "3.11",
      template: templates.find((x) => x.id === "minimal"),
      profile: "custom",
      modules: modules.filter((x) =>
        ["databricks", "ruff", "pytest"].includes(x.id),
      ),
      databricks: {
        bundleName: "remote-demo",
        target: "dev",
        extraExcludes: [],
        examples: false,
      },
      actions: {
        installPackages: true,
        initializeGit: false,
        openInVscode: false,
      },
      editor: {
        tasks: true,
        debug: true,
        documents: true,
        web: true,
        typeChecking: true,
        formatOnSave: "format",
        extensions: "recommend",
      },
    };
    const project = path.join(root, "remote-demo");
    const target = {
      kind: "windows",
      projectUri: Uri.file(project),
      projectPath: project,
    };
    const result = await provisionProject(
      {
        target,
        options,
        pythonVersion: "3.11",
        lifecycleModuleIds: options.modules.map((x) => x.id),
        writeFiles: (version, quarto, resolved) =>
          createProjectFiles(resolved, version, quarto),
      },
      { report() {} },
      { appendLine() {} },
      { isCancellationRequested: false },
    );
    assert.equal(result.runtime, undefined);
    assert.equal(result.packagesInstalled, false);
    for (const name of [
      ".venv",
      ".python-version",
      ".vscode/tasks.json",
      ".vscode/launch.json",
    ])
      await assert.rejects(fs.stat(path.join(project, name)), {
        code: "ENOENT",
      });
    const manifest = parseManifest(
      await fs.readFile(
        path.join(project, ".python-project-creator.json"),
        "utf8",
      ),
      modules,
    );
    assert.equal(manifest.localEnvironment, false);
    assert.equal(manifest.pythonResolved, "");
    const settings = await fs.readFile(
      path.join(project, ".vscode/settings.json"),
      "utf8",
    );
    assert.ok(!settings.includes(".venv"));
    assert.ok(!settings.includes("ruff.interpreter"));
    assert.match(
      await fs.readFile(path.join(project, "README.md"), "utf8"),
      /No local Python environment/,
    );
    await updateGeneratedProject(
      target,
      manifest,
      options,
      [],
      undefined,
      false,
    );
    parseManifest(
      await fs.readFile(
        path.join(project, ".python-project-creator.json"),
        "utf8",
      ),
      modules,
    );
    await assert.rejects(fs.stat(path.join(project, ".python-version")), {
      code: "ENOENT",
    });
  } finally {
    [
      providers.resolvePython,
      tooling.ensureTool,
      env.createProjectEnvironment,
      extensions.offerRecommendedExtensionInstallation,
    ] = saved;
    await fs.rm(root, { recursive: true, force: true });
  }
});
