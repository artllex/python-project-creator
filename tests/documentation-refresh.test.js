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
  renderGuide,
  detectExistingModules,
} = h;
const { createHash } = require("node:crypto");
const hash = (s) =>
  createHash("sha256").update(s.replace(/\r\n/g, "\n")).digest("hex");
async function fixture() {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-doc-refresh-"));
  const options = {
    parentUri: Uri.file(parent),
    projectName: "demo",
    packageName: "demo",
    pythonVersion: "3.11",
    projectManager: "uv",
    pythonProvider: "uv",
    template: (await loadTemplates(resourceRoot)).find(
      (t) => t.id === "minimal",
    ),
    profile: "custom",
    modules: [],
    actions: {
      initializeGit: false,
      installPackages: false,
      openInVscode: false,
    },
  };
  const target = await createProjectFiles(options, "3.11.15");
  const file = (name) => path.join(target.projectPath, name);
  const manifest = parseManifest(
    await fs.readFile(file(".python-project-creator.json"), "utf8"),
  );
  return {
    parent,
    options,
    target,
    file,
    manifest,
    update: () =>
      updateGeneratedProject(target, manifest, options, [], undefined, false),
  };
}
test("known generated guides refresh across versions; edited and unknown text stays untouched", async () => {
  const f = await fixture();
  try {
    const statePath = f.file(".vscode/.python-project-creator-guides.json");
    const state = JSON.parse(await fs.readFile(statePath, "utf8"));
    const uv = f.file("docs/guides/environment/uv.md");
    const previous = "# Previous generated uv guide\n";
    await fs.writeFile(uv, previous);
    state.hashes["environment/uv.md"] = hash(previous);
    await fs.writeFile(statePath, JSON.stringify(state));
    const manual = f.file("docs/guides/project/vscode.md");
    await fs.appendFile(manual, "\nMy manual notes.\n");
    const savedManual = await fs.readFile(manual, "utf8");
    await f.update();
    assert.equal(
      await fs.readFile(uv, "utf8"),
      renderGuide("uv-project", f.options),
    );
    assert.equal(await fs.readFile(manual, "utf8"), savedManual);
    const first = await fs.readFile(statePath, "utf8");
    await f.update();
    assert.equal(await fs.readFile(statePath, "utf8"), first);
    // Unknown older text cannot silently become generator-owned after losing metadata.
    await fs.rm(statePath);
    await fs.writeFile(uv, "# My old uv guide\n");
    await f.update();
    assert.equal(await fs.readFile(uv, "utf8"), "# My old uv guide\n");
    assert.equal(await fs.readFile(manual, "utf8"), savedManual);
  } finally {
    await fs.rm(f.parent, { recursive: true, force: true });
  }
});
test("first upgrade recognizes exact shipped legacy text, tolerates CRLF, and leaves manual index notes", async () => {
  const f = await fixture();
  try {
    const legacy = JSON.parse(
      await fs.readFile(
        path.join(resourceRoot.fsPath, "resources/guide-baselines.json"),
        "utf8",
      ),
    );
    await fs.rm(f.file(".vscode/.python-project-creator-guides.json"));
    await fs.writeFile(
      f.file("docs/guides/environment/uv.md"),
      legacy["uv-project"].replace(/\n/g, "\r\n"),
    );
    const index = f.file("docs/guides/README.md");
    await fs.appendFile(index, "\nKeep my index notes.\n");
    await f.update();
    assert.equal(
      await fs.readFile(f.file("docs/guides/environment/uv.md"), "utf8"),
      renderGuide("uv-project", f.options),
    );
    assert.match(await fs.readFile(index, "utf8"), /Keep my index notes/);
    const before = await fs.readFile(index, "utf8");
    await f.update();
    assert.equal(await fs.readFile(index, "utf8"), before);
  } finally {
    await fs.rm(f.parent, { recursive: true, force: true });
  }
});
test("malformed guide ownership aborts a module update before any project file changes", async () => {
  const f = await fixture();
  try {
    const project = f.file("pyproject.toml");
    const before = await fs.readFile(project, "utf8");
    await fs.writeFile(
      f.file(".vscode/.python-project-creator-guides.json"),
      '{"schemaVersion":2,"hashes":{}}',
    );
    const modules = await loadModules(resourceRoot);
    await assert.rejects(
      updateGeneratedProject(
        f.target,
        f.manifest,
        { ...f.options, modules: modules.filter((m) => m.id === "ruff") },
        ["ruff"],
        undefined,
        false,
      ),
      /Invalid guide generation state/,
    );
    assert.equal(await fs.readFile(project, "utf8"), before);
    await assert.rejects(fs.stat(f.file("docs/guides/development/ruff.md")), {
      code: "ENOENT",
    });
  } finally {
    await fs.rm(f.parent, { recursive: true, force: true });
  }
});
test("adoption detects functional capabilities without guides and ignores guide-only or unrelated dependencies", async () => {
  const f = await fixture();
  try {
    const modules = await loadModules(resourceRoot);
    const detect = (deps) =>
      detectExistingModules(
        f.target.projectUri,
        `[project]\nname="demo"\ndependencies=${JSON.stringify(deps)}\n[dependency-groups]\ndev=[]\n`,
        modules,
      );
    await fs.mkdir(f.file("docs/guides/capabilities"), { recursive: true });
    for (const id of [
      "rest-api",
      "http-client",
      "smtp-email",
      "github-actions",
    ])
      await fs.writeFile(
        f.file("docs/guides/capabilities/" + id + ".md"),
        "Documentation only",
      );
    assert.deepEqual(
      await detect(["httpx>=0.28", "tenacity", "fastapi", "uvicorn"]),
      [],
    );
    const assets = {
      "api.py": "from fastapi import FastAPI\napp = FastAPI()\n",
      "http_client.py": "def get_json(url):\n    return {}\n",
      "email_sender.py":
        "def send_email(recipient, subject, body):\n    pass\n",
    };
    for (const [name, content] of Object.entries(assets))
      await fs.writeFile(f.file("src/demo/" + name), content);
    await fs.rm(f.file("docs/guides"), { recursive: true, force: true });
    await fs.mkdir(f.file(".github/workflows"), { recursive: true });
    await fs.writeFile(
      f.file(".github/workflows/custom-checks.yaml"),
      "name: CI\non: push\njobs:\n  checks:\n    runs-on: ubuntu-latest\n    steps: []\n",
    );
    assert.deepEqual(
      (await detect(["httpx", "tenacity", "fastapi", "uvicorn"])).sort(),
      ["github-actions", "http-client", "rest-api", "smtp-email"].sort(),
    );
    assert.ok(!(await detect(["httpx"])).includes("http-client"));
    await fs.writeFile(
      f.file(".github/workflows/custom-checks.yaml"),
      "jobs: [broken",
    );
    await assert.rejects(detect([]), /Invalid GitHub Actions/);
  } finally {
    await fs.rm(f.parent, { recursive: true, force: true });
  }
});

test("Refresh Project Guides updates documentation only and reports preserved notes without invoking tools", async () => {
  const f = await fixture();
  const mock = h.mockVscode;
  const before = {
    folders: mock.workspace.workspaceFolders,
    info: mock.window.showInformationMessage,
    error: mock.window.showErrorMessage,
  };
  const { withVscode } = require("./helpers/vscode.cjs");
  const { refreshGuidesCommand } = withVscode(mock, () =>
    require("../out/refreshGuidesCommand"),
  );
  try {
    const unchanged = [
      "pyproject.toml",
      ".python-version",
      ".python-project-creator.json",
      "src/demo/__init__.py",
    ];
    const contents = await Promise.all(
      unchanged.map((name) => fs.readFile(f.file(name), "utf8")),
    );
    const notes = f.file("docs/guides/environment/uv.md");
    await fs.appendFile(notes, "\nKeep my personal notes.\n");
    mock.workspace.workspaceFolders = [{ uri: f.target.projectUri }];
    const messages = [],
      lines = [];
    mock.window.showInformationMessage = async (value) => messages.push(value);
    mock.window.showErrorMessage = async (value) => assert.fail(value);
    await refreshGuidesCommand(
      { extensionUri: resourceRoot },
      { appendLine: (value) => lines.push(value) },
    );
    assert.ok(messages.some((value) => value.includes("guides refreshed")));
    assert.ok(
      lines.some((value) =>
        value.includes("Preserved guide: docs/guides/environment/uv.md"),
      ),
    );
    assert.match(await fs.readFile(notes, "utf8"), /Keep my personal notes/);
    assert.deepEqual(
      await Promise.all(
        unchanged.map((name) => fs.readFile(f.file(name), "utf8")),
      ),
      contents,
    );
  } finally {
    mock.workspace.workspaceFolders = before.folders;
    mock.window.showInformationMessage = before.info;
    mock.window.showErrorMessage = before.error;
    await fs.rm(f.parent, { recursive: true, force: true });
  }
});

test("every shipped module has catalog metadata, a readable guide and any declared assets for all managers", async () => {
  const { moduleIds, moduleMetadata } = require("../out/moduleCatalog");
  const { guideDescriptor } = require("../out/guideCatalog");
  const modules = await loadModules(resourceRoot);
  const moduleFiles = (
    await fs.readdir(path.join(resourceRoot.fsPath, "resources/modules"))
  ).filter((name) => name.endsWith(".json"));
  assert.deepEqual(
    moduleFiles.sort(),
    moduleIds.map((id) => id + ".json").sort(),
  );
  const assetFiles = (
    await fs.readdir(path.join(resourceRoot.fsPath, "resources/module-assets"))
  ).filter((name) => name.endsWith(".json"));
  assert.deepEqual(
    assetFiles.sort(),
    moduleIds
      .filter((id) => moduleMetadata(id).assets)
      .map((id) => id + ".json")
      .sort(),
  );
  assert.deepEqual(modules.map((m) => m.id).sort(), [...moduleIds].sort());
  for (const module of modules) {
    const descriptor = guideDescriptor(module.id);
    assert.ok(
      descriptor.fileName.startsWith(
        ["jupyter", "pyspark-local", "spark-connect"].includes(module.id)
          ? "environment/"
          : module.category === "capability"
            ? "capabilities/"
            : "development/",
      ),
    );
    if (moduleMetadata(module.id).assets)
      await fs.access(
        path.join(
          resourceRoot.fsPath,
          "resources/module-assets",
          module.id + ".json",
        ),
      );
    for (const manager of ["uv", "poetry", "pdm", "hatch", "conda"]) {
      const body = renderGuide(module.id, {
        projectName: "demo",
        packageName: "demo",
        pythonVersion: "3.11",
        projectManager: manager,
      });
      assert.doesNotMatch(body, /\{\{\w+\}\}/);
      assert.match(body, /^# /);
      assert.ok(body.includes("## "));
      assert.ok(body.includes("https://"));
    }
  }
});
