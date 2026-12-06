const {
  test,
  assert,
  fs,
  path,
  os,
  Uri,
  loadTemplates,
  loadModules,
  createProjectFiles,
  parseManifest,
  updateGeneratedProject,
  resourceRoot,
} = require("./helpers/managerHarness.cjs")();
test("template guides are generated, indexed once and preserve manual edits during module addition", async () => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-guides-"));
  try {
    const templates = await loadTemplates(resourceRoot),
      modules = await loadModules(resourceRoot);
    for (const template of templates) {
      const options = {
        parentUri: Uri.file(parent),
        projectName: "guide-" + template.id,
        packageName: "guide_" + template.id.replaceAll("-", "_"),
        pythonVersion: "3.11",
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
      const target = await createProjectFiles(options, "3.11.15");
      const guide = path.join(
        target.projectPath,
        "docs/guides/templates/" + template.id + ".md",
      );
      await fs.appendFile(guide, "\nManual template note.\n");
      const manifest = parseManifest(
        await fs.readFile(
          path.join(target.projectPath, ".python-project-creator.json"),
          "utf8",
        ),
      );
      const expanded = {
        ...options,
        modules: modules.filter((m) => m.id === "ruff"),
      };
      for (let n = 0; n < 2; n++)
        await updateGeneratedProject(
          target,
          manifest,
          expanded,
          ["ruff"],
          undefined,
          false,
        );
      assert.match(await fs.readFile(guide, "utf8"), /Manual template note/);
      const index = await fs.readFile(
        path.join(target.projectPath, "docs/guides/README.md"),
        "utf8",
      );
      assert.equal(
        index.split("](./templates/" + template.id + ".md)").length - 1,
        1,
      );
      assert.match(
        await fs.readFile(path.join(target.projectPath, "README.md"), "utf8"),
        /docs\/guides\/README.md/,
      );
    }
  } finally {
    await fs.rm(parent, { recursive: true, force: true });
  }
});
