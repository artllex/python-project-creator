const {
  test,
  assert,
  fs,
  path,
  os,
  Uri,
  parseManifest,
  createProjectFiles,
  updateGeneratedProject,
  loadModules,
  loadTemplates,
  resourceRoot,
  managers,
  sample,
} = require("./helpers/managerHarness.cjs")();

test("manifest validates new managers, paths, provider selection and legacy defaults", () => {
  assert.deepEqual(parseManifest(JSON.stringify(sample)), {
    ...sample,
    projectManager: "poetry",
    pythonProvider: "uv",
  });
  for (const manager of managers) {
    const valid = {
      ...sample,
      projectManager: manager,
      pythonProvider: manager,
      pythonExecutable:
        manager === "conda"
          ? "/tmp/demo/.conda/bin/python"
          : "C:\\Python\\python.exe",
    };
    assert.equal(parseManifest(JSON.stringify(valid)).projectManager, manager);
    assert.throws(() =>
      parseManifest(JSON.stringify({ ...valid, pythonExecutable: "python" })),
    );
  }
  assert.throws(() =>
    parseManifest(JSON.stringify({ ...sample, pythonProvider: "unknown" })),
  );
  assert.throws(() =>
    parseManifest(
      JSON.stringify({
        ...sample,
        pythonProvider: "conda",
        projectManager: "uv",
      }),
    ),
  );
  assert.throws(() =>
    parseManifest(JSON.stringify({ ...sample, pythonProvider: "existing" })),
  );
});

test("adoption pins the verified exact patch when an existing pin is minor-only or absent", async () => {
  const root = await fs.mkdtemp(
    path.join(os.tmpdir(), "ppc-manager-adoption-"),
  );
  try {
    const [modules, templates] = await Promise.all([
      loadModules(resourceRoot),
      loadTemplates(resourceRoot),
    ]);
    for (const pin of [undefined, "3.11"]) {
      const parent = path.join(root, pin ? "minor" : "absent");
      await fs.mkdir(parent);
      const options = {
        parentUri: Uri.file(parent),
        projectManager: "pdm",
        pythonProvider: "pdm",
        projectName: "adoption-demo",
        packageName: "adoption_demo",
        pythonVersion: "3.11",
        template: templates.find((t) => t.id === "minimal"),
        profile: "custom",
        modules: [],
        actions: {
          initializeGit: false,
          installPackages: false,
          openInVscode: false,
        },
      };
      const target = await createProjectFiles(options, "3.11.15", undefined);
      const pinPath = path.join(target.projectPath, ".python-version");
      if (pin) await fs.writeFile(pinPath, pin + "\n");
      else await fs.unlink(pinPath);
      const manifest = {
        ...sample,
        projectName: "adoption-demo",
        packageName: "adoption_demo",
        projectManager: "pdm",
        pythonProvider: "pdm",
      };
      await updateGeneratedProject(
        target,
        manifest,
        options,
        [],
        undefined,
        false,
      );
      assert.equal((await fs.readFile(pinPath, "utf8")).trim(), "3.11.15");
      await fs.writeFile(pinPath, "3.12.1\n");
      await assert.rejects(
        updateGeneratedProject(target, manifest, options, [], undefined, false),
        /conflicts/,
      );
    }
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});
