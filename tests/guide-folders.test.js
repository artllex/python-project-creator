const {
  test,
  assert,
  fs,
  path,
  os,
  Uri,
  loadTemplates,
  createProjectFiles,
  parseManifest,
  updateGeneratedProject,
  resourceRoot,
} = require("./helpers/managerHarness.cjs")();
test("flat guides migrate losslessly, repair relative links and reject conflicting copies before writes", async () => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-guide-folders-"));
  try {
    const templates = await loadTemplates(resourceRoot);
    const options = {
      parentUri: Uri.file(parent),
      projectName: "demo",
      packageName: "demo",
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
    };
    const target = await createProjectFiles(options, "3.11.15"),
      base = target.projectPath;
    const manifest = parseManifest(
      await fs.readFile(
        path.join(base, ".python-project-creator.json"),
        "utf8",
      ),
    );
    const old = path.join(base, "docs/guides/uv.md"),
      dest = path.join(base, "docs/guides/environment/uv.md");
    await fs.rm(dest);
    await fs.writeFile(
      old,
      "# Manual uv\n\nKeep this note. [VS Code](vscode.md#test)\n",
    );
    const index = path.join(base, "docs/guides/README.md");
    await fs.writeFile(
      index,
      "# My index\n\nKeep my index note.\n- [uv](./uv.md)\n",
    );
    await updateGeneratedProject(
      target,
      manifest,
      options,
      [],
      undefined,
      false,
    );
    assert.match(await fs.readFile(dest, "utf8"), /Keep this note/);
    assert.match(
      await fs.readFile(dest, "utf8"),
      /\(\.\.\/project\/vscode.md#test\)/,
    );
    await assert.rejects(fs.stat(old), { code: "ENOENT" });
    assert.match(await fs.readFile(index, "utf8"), /Keep my index note/);
    assert.match(await fs.readFile(index, "utf8"), /environment\/uv.md/);
    const first = await fs.readFile(index, "utf8");
    await updateGeneratedProject(
      target,
      manifest,
      options,
      [],
      undefined,
      false,
    );
    assert.equal(await fs.readFile(index, "utf8"), first);
    await fs.writeFile(old, "Conflicting old guide");
    const before = await fs.readFile(path.join(base, "pyproject.toml"), "utf8");
    await assert.rejects(
      updateGeneratedProject(target, manifest, options, [], undefined, false),
      /Conflicting guide copies/,
    );
    assert.equal(await fs.readFile(old, "utf8"), "Conflicting old guide");
    assert.equal(
      await fs.readFile(path.join(base, "pyproject.toml"), "utf8"),
      before,
    );
    await fs.rm(dest);
    await fs.writeFile(old, "Old manual guide");
    await fs.writeFile(
      path.join(base, ".vscode/.python-project-creator-readme.json"),
      '{"schemaVersion":2}',
    );
    await assert.rejects(
      updateGeneratedProject(target, manifest, options, [], undefined, false),
      /Invalid README generation state/,
    );
    assert.equal(await fs.readFile(old, "utf8"), "Old manual guide");
    await assert.rejects(fs.stat(dest), { code: "ENOENT" });
  } finally {
    await fs.rm(parent, { recursive: true, force: true });
  }
});
