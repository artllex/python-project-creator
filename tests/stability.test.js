const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const Module = require("node:module");
const {
  dependencyName,
  readTomlStringArray,
  readTomlStringFromSection,
  mergeTomlStringArrayInSection,
  hasTomlSection,
  insertBeforeBuildSystem,
} = require("../out/tomlDocument.js");
const {
  parseJsoncObject,
  mergeJsoncDefaults,
  mergeJsoncRecommendations,
} = require("../out/jsoncDocument.js");

// A filesystem-backed VS Code API substitute: exercises the real generated-file
// pipeline without launching an extension host or executing system installers.
class Uri {
  constructor(scheme, authority, p) {
    this.scheme = scheme;
    this.authority = authority;
    this.path = p;
    this.fsPath = p;
  }
  static file(p) {
    return new Uri("file", "", p);
  }
  static from({ scheme, authority = "", path: p }) {
    return new Uri(scheme, authority, p);
  }
  static joinPath(uri, ...parts) {
    return new Uri(
      uri.scheme,
      uri.authority,
      path.posix.join(uri.path, ...parts),
    );
  }
  toString() {
    return `${this.scheme}://${this.authority}${this.path}`;
  }
}
class FileSystemError extends Error {}
const mockVscode = {
  Uri,
  FileSystemError,
  workspace: {
    isTrusted: true,
    fs: {
      readFile: (u) => fs.readFile(u.fsPath),
      writeFile: (u, b) => fs.writeFile(u.fsPath, b),
      stat: (u) => fs.stat(u.fsPath),
      createDirectory: (u) => fs.mkdir(u.fsPath, { recursive: true }),
      delete: (u, o) =>
        fs.rm(u.fsPath, { recursive: o.recursive, force: true }),
      rename: (a, b) => fs.rename(a.fsPath, b.fsPath),
    },
  },
  window: { showErrorMessage: async () => undefined },
};
const originalLoad = Module._load;
Module._load = function (request, ...args) {
  return request === "vscode"
    ? mockVscode
    : originalLoad.call(this, request, ...args);
};
const {
  createProjectTarget,
  toVscodeWorkspaceUri,
} = require("../out/platform.js");
const {
  parseManifest,
  assertCompatiblePyproject,
} = require("../out/projectAdoption.js");
const { detectExistingModules } = require("../out/moduleDetection.js");
const { createProjectFiles } = require("../out/projectFiles.js");
const { updateGeneratedProject } = require("../out/projectUpdater.js");
const { provisionProject } = require("../out/projectProvisioner.js");
const { runProcess } = require("../out/processRunner.js");
const { readOrAdoptManifest } = require("../out/projectAdoption.js");
const { createProjectCommand } = require("../out/createProjectCommand.js");
const { addModuleCommand } = require("../out/addModuleCommand.js");
const { loadModules } = require("../out/moduleRepository.js");
const { loadTemplates } = require("../out/templateRepository.js");
const { resolveModuleDependencies } = require("../out/moduleGraph.js");
const {
  updateProjectStructure,
  mergeStructureReadme,
} = require("../out/projectStructure.js");
Module._load = originalLoad;
const resourceRoot = Uri.file(path.resolve(__dirname, ".."));
const baseline = `[project]\nname = 'demo'\ndependencies = ['pandas>=2', "psycopg[binary]", # "do not install" [ ]\n  'SQLAlchemy>=2' # custom version\n]\n[dependency-groups]\ndev = [{include-group = 'lint'}, 'pytest>=8']\n[tool.custom]\nconfig = 'keep this'\n[build-system]\nrequires = ['poetry-core']\n`;

test("TOML preserves single quotes, inline comments, restrictions, unrelated tables and includes", () => {
  const updated = mergeTomlStringArrayInSection(
    baseline,
    "project",
    "dependencies",
    ["pandas", "sqlalchemy", "jupyterlab"],
  );
  assert.deepEqual(readTomlStringArray(updated, "project", "dependencies"), [
    "pandas>=2",
    "psycopg[binary]",
    "SQLAlchemy>=2",
    "jupyterlab",
  ]);
  assert.match(updated, /# "do not install" \[ \]/);
  assert.match(updated, /'SQLAlchemy>=2', # custom version/);
  assert.match(updated, /\[tool\.custom\]\nconfig = 'keep this'/);
  assert.equal(
    mergeTomlStringArrayInSection(updated, "project", "dependencies", [
      "jupyterlab",
    ]),
    updated,
  );
  assert.equal(readTomlStringFromSection(updated, "project", "name"), "demo");
  const dev = mergeTomlStringArrayInSection(
    updated,
    "dependency-groups",
    "dev",
    ["pytest", "mypy"],
  );
  assert.match(dev, /\{include-group = 'lint'\}/);
  assert.deepEqual(readTomlStringArray(dev, "dependency-groups", "dev"), [
    "pytest>=8",
    "mypy",
  ]);
});
test("TOML empty, trailing-comma, CRLF, inline and commented arrays are lossless except for insertions", () => {
  for (const body of [
    "[]",
    '["pandas"]',
    '["pandas",]',
    "[ # existing comment\r\n]",
    '[\r\n  "pandas" # note\r\n]',
  ]) {
    const source = `[project]\r\ndependencies = ${body}\r\n[build-system]\r\nrequires = []\r\n`;
    const updated = mergeTomlStringArrayInSection(
      source,
      "project",
      "dependencies",
      ["ruff"],
    );
    assert.ok(
      readTomlStringArray(updated, "project", "dependencies").includes("ruff"),
    );
    assert.ok(updated.endsWith("[build-system]\r\nrequires = []\r\n"));
    assert.equal(
      mergeTomlStringArrayInSection(updated, "project", "dependencies", [
        "ruff",
      ]),
      updated,
    );
  }
});
test("TOML ignores header text in comments and multiline strings and rejects malformed arrays", () => {
  const source = `[tool.foo]\ntext = """\n[project]\nfoo = 1\n"""\n# [project]\n[project]\ndependencies = ['a']\n`;
  assert.equal(hasTomlSection(source, "project"), true);
  assert.deepEqual(readTomlStringArray(source, "project", "dependencies"), [
    "a",
  ]);
  assert.throws(
    () =>
      mergeTomlStringArrayInSection(
        '[project]\ndependencies = ["a" "b"]',
        "project",
        "dependencies",
        ["ruff"],
      ),
    /Missing comma|Invalid TOML/,
  );
  assert.throws(
    () =>
      mergeTomlStringArrayInSection(
        "[project]\ndependencies = [123]",
        "project",
        "dependencies",
        ["ruff"],
      ),
    /Unsupported item/,
  );
  assert.throws(
    () =>
      mergeTomlStringArrayInSection(
        '[project]\ndependencies = ["a"',
        "project",
        "dependencies",
        ["ruff"],
      ),
    /Unterminated|Invalid TOML/,
  );
});
test("PEP 508 names normalize underscores, dots, case, extras, markers, pins and direct URLs", () => {
  assert.equal(dependencyName("Pandas>=2"), "pandas");
  assert.equal(
    dependencyName('PSYCOPG[binary]>=3; python_version > "3.10"'),
    "psycopg",
  );
  assert.equal(
    dependencyName("Pre_Commit @ https://example.invalid/a.whl"),
    "pre-commit",
  );
  assert.equal(dependencyName("a..b"), "a-b");
});
test("JSONC adds missing settings recursively, preserves existing values and comments", () => {
  const source = `{\n // top comment\n "python.defaultInterpreterPath": "custom",\n "[python]": { /* user formatting */ "editor.formatOnSave": false, },\n "custom": [1,2,],\n}\n`;
  const desired = {
    "python.defaultInterpreterPath": "generated",
    "[python]": {
      "editor.formatOnSave": true,
      "editor.defaultFormatter": "ruff",
    },
    "quarto.path": "quarto",
  };
  const updated = mergeJsoncDefaults(source, desired);
  const parsed = parseJsoncObject(updated);
  assert.equal(parsed["python.defaultInterpreterPath"], "custom");
  assert.equal(parsed["[python]"]["editor.formatOnSave"], false);
  assert.equal(parsed["[python]"]["editor.defaultFormatter"], "ruff");
  assert.deepEqual(parsed.custom, [1, 2]);
  assert.equal(parsed["quarto.path"], "quarto");
  assert.match(updated, /\/\/ top comment/);
  assert.match(updated, /\/\* user formatting \*\//);
  assert.equal(mergeJsoncDefaults(updated, desired), updated);
});
test("JSONC recommendations preserve existing comments and honor unwanted recommendations", () => {
  const source =
    '{ "recommendations": ["old.id", /* keep */], "unwantedRecommendations": ["blocked.id"], }';
  const updated = mergeJsoncRecommendations(source, [
    "OLD.ID",
    "new.id",
    "blocked.id",
  ]);
  assert.deepEqual(parseJsoncObject(updated).recommendations, [
    "old.id",
    "new.id",
  ]);
  assert.match(updated, /\/\* keep \*\//);
  assert.equal(mergeJsoncRecommendations(updated, ["new.id"]), updated);
});
test("JSONC rejects malformed and duplicate keys instead of replacing existing settings", () => {
  for (const bad of [
    "{broken",
    '{"a":1 "b":2}',
    '{"a":1,"a":2}',
    '{"a": /* unclosed',
    "[]",
  ])
    assert.throws(() => mergeJsoncDefaults(bad, { x: 1 }));
  assert.throws(() =>
    mergeJsoncRecommendations('{"recommendations":42}', ["x"]),
  );
});
test("Windows UNC and remote WSL target routing use the distro and Linux path", () => {
  const uri = Uri.file("C:\\work\\demo");
  assert.equal(createProjectTarget(uri).kind, "windows");
  const unc = Uri.file("\\\\wsl.localhost\\Ubuntu-22.04\\home\\arkad\\demo");
  const target = createProjectTarget(unc);
  assert.equal(target.distroName, "Ubuntu-22.04");
  assert.equal(target.linuxPath, "/home/arkad/demo");
  const remote = toVscodeWorkspaceUri(target);
  assert.equal(remote.scheme, "vscode-remote");
  assert.equal(remote.authority, "wsl+Ubuntu-22.04");
  assert.equal(createProjectTarget(remote).linuxPath, target.linuxPath);
  assert.equal(createProjectTarget(remote).uncPath, unc.fsPath);
  assert.throws(
    () =>
      createProjectTarget(
        Uri.from({
          scheme: "vscode-remote",
          authority: "ssh-remote+host",
          path: "/demo",
        }),
      ),
    /Only Remote WSL/,
  );
});
const manifest = {
  schemaVersion: 1,
  projectName: "demo",
  packageName: "demo",
  templateId: "minimal",
  templateLabel: "Minimal",
  profile: "custom",
  modules: ["jupyter", "quarto"],
  pythonRequested: "3.11",
  pythonResolved: "3.11.14",
};
test("manifest validation rejects unknown/duplicate modules, bad versions, path traversal and incompatible profiles", () => {
  assert.deepEqual(parseManifest(JSON.stringify(manifest)), manifest);
  for (const invalid of [
    { modules: ["unknown"] },
    { modules: ["quarto"] },
    { modules: ["jupyter", "jupyter"] },
    { profile: "other" },
    { profile: "strict" },
    { templateId: "unknown" },
    { pythonResolved: "3.12.1" },
    { pythonResolved: "3.11" },
    { pythonRequested: "3.11.8" },
    { pythonRequested: "3.011" },
    { packageName: "../escape" },
    { projectName: "" },
  ])
    assert.throws(
      () => parseManifest(JSON.stringify({ ...manifest, ...invalid })),
      /invalid/,
    );
});
test("existing module detection handles versioned packages and ignores comments", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-detection-"));
  try {
    const modules = await loadModules(resourceRoot);
    const content = `[project]\ndependencies = ['SQLAlchemy>=2','jupyterlab>=4'] # "mypy"\n[dependency-groups]\ndev = ['Pre_Commit>=4', 'pytest[testing]>=8']\n`;
    assert.deepEqual(
      new Set(await detectExistingModules(Uri.file(root), content, modules)),
      new Set(["sqlalchemy", "jupyter", "pre-commit", "pytest"]),
    );
    assert.doesNotThrow(() => assertCompatiblePyproject(content));
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});
test("untrusted workspace is blocked before provisioning or writing", async () => {
  mockVscode.workspace.isTrusted = false;
  try {
    await assert.rejects(
      provisionProject({}, null, null, null),
      /trusted workspace/,
    );
  } finally {
    mockVscode.workspace.isTrusted = true;
  }
});
test("generate then add all remaining modules; preserve user changes, reject malformed settings, and remain idempotent", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-integration-"));
  try {
    const [modules, templates] = await Promise.all([
      loadModules(resourceRoot),
      loadTemplates(resourceRoot),
    ]);
    const options = {
      parentUri: Uri.file(root),
      projectName: "demo",
      packageName: "demo",
      pythonVersion: "3.11",
      template: templates.find((t) => t.id === "minimal"),
      profile: "quick",
      modules: resolveModuleDependencies(["ruff"], modules),
      actions: {
        initializeGit: false,
        installPackages: false,
        openInVscode: false,
      },
    };
    const target = await createProjectFiles(options, "3.11.14", undefined);
    const base = target.projectPath;
    const read = (n) => fs.readFile(path.join(base, n), "utf8");
    const write = (n, v) => fs.writeFile(path.join(base, n), v);
    const originalManifest = parseManifest(
      await read(".python-project-creator.json"),
    );
    assert.doesNotMatch(await read("pyproject.toml"), /authors =/);
    await write(
      "pyproject.toml",
      (await read("pyproject.toml")).replace(
        "dependencies = []",
        "dependencies = ['pandas>=2', 'psycopg[binary]'] # preserve\n",
      ),
    );
    const settings =
      '{ // user\n "editor.fontSize": 17,\n "python.defaultInterpreterPath": "custom",\n}';
    await write(".vscode/settings.json", settings);
    await write(
      "docs/guides/README.md",
      "# My manual guide index\n\nKeep these notes.\n",
    );
    await write("docs/guides/poetry.md", "# My Poetry notes\n");
    await fs.mkdir(path.join(base, "tests"), { recursive: true });
    await write("tests/test_smoke.py", "# My custom smoke test\n");
    await write("README.md", "# My hand-written README\n");
    const added = modules.filter((x) => x.id !== "ruff").map((x) => x.id);
    const expanded = {
      ...options,
      profile: "custom",
      modules: resolveModuleDependencies(
        modules.map((x) => x.id),
        modules,
      ),
    };
    const before = await read("pyproject.toml");
    await write(".vscode/settings.json", "{bad");
    await assert.rejects(
      updateGeneratedProject(
        target,
        originalManifest,
        expanded,
        added,
        undefined,
        false,
      ),
      /Invalid JSONC/,
    );
    assert.equal(await read("pyproject.toml"), before);
    assert.equal(await read(".vscode/settings.json"), "{bad");
    await write(".vscode/settings.json", settings);
    await write("pyproject.toml", before + "\n[tool.broken]\nx = INVALID\n");
    await assert.rejects(
      updateGeneratedProject(
        target,
        originalManifest,
        expanded,
        added,
        undefined,
        false,
      ),
      /Invalid TOML/,
    );
    assert.equal(await read(".vscode/settings.json"), settings);
    assert.deepEqual(
      parseManifest(await read(".python-project-creator.json")),
      originalManifest,
    );
    await write("pyproject.toml", before);
    await updateGeneratedProject(
      target,
      originalManifest,
      expanded,
      added,
      undefined,
      false,
    );
    assert.match(await read("docs/guides/README.md"), /Keep these notes/);
    assert.match(await read("docs/guides/README.md"), /quarto.md/);
    assert.equal(await read("docs/guides/poetry.md"), "# My Poetry notes\n");
    assert.equal(await read("tests/test_smoke.py"), "# My custom smoke test\n");
    assert.match(await read("README.md"), /My hand-written README/);
    const toml = await read("pyproject.toml");
    const updated = await read(".vscode/settings.json");
    assert.match(toml, /'pandas>=2'/);
    assert.match(toml, /'psycopg\[binary\]'/);
    assert.match(toml, /pandas-stubs/);
    assert.match(toml, /# preserve/);
    assert.match(updated, /\/\/ user/);
    assert.equal(
      parseJsoncObject(updated)["python.defaultInterpreterPath"],
      "custom",
    );
    assert.deepEqual(
      new Set(
        parseManifest(await read(".python-project-creator.json")).modules,
      ),
      new Set(modules.map((x) => x.id)),
    );
    for (const file of [
      "_quarto.yml",
      "reports/index.qmd",
      ".pre-commit-config.yaml",
      "tests/test_smoke.py",
      "docs/guides/quarto.md",
      "docs/guides/pre-commit.md",
    ])
      assert.ok(await read(file));
    await updateGeneratedProject(
      target,
      originalManifest,
      expanded,
      added,
      undefined,
      false,
    );
    assert.equal(await read("pyproject.toml"), toml);
    assert.equal(await read(".vscode/settings.json"), updated);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("quoted TOML table and key names work without matching unrelated dotted assignments", () => {
  const source = `['project']\nother . dependencies = ['keep']\n'dependencies' = ['pandas']\n[tool."ruff"]\nline-length=100\n[[tool.other]]\nvalue=1\n`;
  const merged = mergeTomlStringArrayInSection(
    source,
    "project",
    "dependencies",
    ["ruff"],
  );
  assert.deepEqual(readTomlStringArray(merged, "project", "dependencies"), [
    "pandas",
    "ruff",
  ]);
  assert.match(merged, /other \. dependencies = \['keep'\]/);
  assert.equal(hasTomlSection(merged, "tool.ruff"), true);
});

test("TOML rejects invalid unrelated values, duplicate keys and mixed invalid syntax", () => {
  for (const tail of ["x = INVALID", "x = 1\nx = 2", 'x = "bad\\q"']) {
    assert.throws(
      () =>
        mergeTomlStringArrayInSection(
          "[project]\ndependencies = []\n[tool.custom]\n" + tail,
          "project",
          "dependencies",
          ["ruff"],
        ),
      /Invalid TOML/,
    );
  }
});
test("JSONC preserves BOM, CRLF, nested duplicates fail closed and scalar defaults win", () => {
  const source = '\uFEFF{\r\n"x": null, "obj": {"a": false,}, /*keep*/\r\n}';
  const updated = mergeJsoncDefaults(source, {
    x: { a: 1 },
    obj: { a: true, b: 2 },
  });
  assert.equal(updated.charCodeAt(0), 0xfeff);
  assert.equal(parseJsoncObject(updated).x, null);
  assert.equal(parseJsoncObject(updated).obj.a, false);
  assert.equal(parseJsoncObject(updated).obj.b, 2);
  assert.match(updated, /\/\*keep\*\//);
  assert.equal(mergeJsoncDefaults(updated, { obj: { b: 2 } }), updated);
  assert.throws(
    () => mergeJsoncDefaults('{"nested":{"a":1,"a":2}}', { x: 1 }),
    /duplicate/,
  );
});
test("manifest rejects unsafe numeric version components", () => {
  assert.throws(
    () =>
      parseManifest(
        JSON.stringify({
          ...manifest,
          pythonRequested: "3.99999999999999999999999999",
          pythonResolved: "3.99999999999999999999999999.0",
        }),
      ),
    /invalid/,
  );
});

test("inline TOML tool configuration is recognized and conflicting table insertions fail", () => {
  const source =
    "[project]\ndependencies = []\n[tool]\nruff = {line-length = 100}\n";
  assert.equal(hasTomlSection(source, "tool.ruff"), true);
  assert.throws(() =>
    insertBeforeBuildSystem(source, "[tool.ruff]\nline-length=88"),
  );
});
test("process helpers and both command entry points enforce Workspace Trust", async () => {
  mockVscode.workspace.isTrusted = false;
  const logged = [];
  const output = { appendLine: (x) => logged.push(x), show: () => {} };
  try {
    await assert.rejects(
      runProcess("must-not-start", [], { output }),
      /trusted workspace/,
    );
    await createProjectCommand(undefined, output);
    await addModuleCommand(undefined, output);
    assert.equal(
      logged.filter((line) => line.includes("trusted workspace")).length,
      2,
    );
  } finally {
    mockVscode.workspace.isTrusted = true;
  }
});
test("adoption requires consent, preserves project files, and rejects a conflicting Python pin", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-adoption-"));
  const previousWarning = mockVscode.window.showWarningMessage;
  const previousInput = mockVscode.window.showInputBox;
  try {
    const modules = await loadModules(resourceRoot);
    const toml =
      '[project]\nname="adopted-demo"\nrequires-python=">=3.11,<3.12"\ndependencies=[]\n[dependency-groups]\ndev=[]\n';
    await fs.writeFile(path.join(root, "pyproject.toml"), toml);
    await fs.writeFile(path.join(root, ".python-version"), "3.11.15\n");
    mockVscode.window.showWarningMessage = async () => undefined;
    assert.equal(await readOrAdoptManifest(Uri.file(root), modules), undefined);
    mockVscode.window.showWarningMessage = async () => "Adopt project";
    mockVscode.window.showInputBox = async () => "3.11.15";
    const adopted = await readOrAdoptManifest(Uri.file(root), modules);
    assert.equal(adopted.projectName, "adopted-demo");
    assert.equal(adopted.pythonResolved, "3.11.15");
    assert.equal(
      await fs.readFile(path.join(root, "pyproject.toml"), "utf8"),
      toml,
    );
    await assert.rejects(
      fs.stat(path.join(root, ".python-project-creator.json")),
      { code: "ENOENT" },
    );
    await fs.writeFile(
      path.join(root, ".python-project-creator.json"),
      JSON.stringify({
        ...adopted,
        pythonRequested: "3.11",
        pythonResolved: "3.11.14",
      }),
    );
    await assert.rejects(
      readOrAdoptManifest(Uri.file(root), modules),
      /conflicts with .python-version/,
    );
  } finally {
    mockVscode.window.showWarningMessage = previousWarning;
    mockVscode.window.showInputBox = previousInput;
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("README structure describes only existing files, expands with modules and preserves manual text", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-structure-"));
  try {
    const [modules, templates] = await Promise.all([
      loadModules(resourceRoot),
      loadTemplates(resourceRoot),
    ]);
    const options = {
      parentUri: Uri.file(root),
      projectName: "structure-demo",
      packageName: "structure_demo",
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
    const base = target.projectPath;
    const read = () => fs.readFile(path.join(base, "README.md"), "utf8");
    let text = await read();
    assert.match(text, /Project structure/);
    assert.match(text, /# Documentation\n\n## Project guides/);
    assert.match(
      text,
      /## Modules\n\nNo optional modules selected.\n\n## Setup/,
    );
    assert.match(text, /^- \[pyproject.toml\]\(pyproject.toml\)$/m);
    assert.doesNotMatch(
      text,
      /^- \[(?:poetry.lock|.venv\/|_quarto.yml|tests\/)\]/m,
    );
    await fs.mkdir(path.join(base, ".venv"));
    await fs.writeFile(path.join(base, "poetry.lock"), "# test");
    await fs.writeFile(
      path.join(base, "poetry.toml"),
      "[virtualenvs]\nin-project = true",
    );
    await fs.writeFile(
      path.join(base, "README.md"),
      "My introduction\n" + text + "\nMy footer\n",
    );
    await updateProjectStructure(target.projectUri, options);
    text = await read();
    assert.match(text, /^- \[poetry.lock\]\(poetry.lock\)$/m);
    assert.match(text, /^- \[.venv\/\]\(.venv\/\)$/m);
    assert.ok(text.startsWith("My introduction"));
    assert.ok(text.endsWith("My footer\n"));
    await updateProjectStructure(target.projectUri, options);
    assert.equal(await read(), text);
    const manifest = parseManifest(
      await fs.readFile(
        path.join(base, ".python-project-creator.json"),
        "utf8",
      ),
    );
    const expanded = {
      ...options,
      modules: resolveModuleDependencies(["pytest", "ruff", "quarto"], modules),
    };
    await updateGeneratedProject(
      target,
      manifest,
      expanded,
      expanded.modules.map((m) => m.id),
      undefined,
      false,
    );
    text = await read();
    assert.match(text, /^- \[tests\/\]\(tests\/\)$/m);
    assert.match(text, /^- \[_quarto.yml\]\(_quarto.yml\)$/m);
    assert.match(text, /^- \[notebooks\/\]\(notebooks\/\)$/m);
    const manual = text.replace(
      "Kod źródłowy Twojej aplikacji",
      "Mój ręcznie zmieniony opis aplikacji",
    );
    await fs.writeFile(path.join(base, "README.md"), manual);
    await updateProjectStructure(target.projectUri, expanded);
    assert.equal(await read(), manual);
    const crlf = mergeStructureReadme(
      "# Demo\n",
      "## Structure\ntext\n",
    ).replace(/\n/g, "\r\n");
    assert.match(
      mergeStructureReadme(
        crlf,
        "## Structure\nupdated\n",
        "## Structure\ntext\n",
      ),
      /updated/,
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("README migrates intact legacy blocks and preserves edited legacy content", () => {
  const crypto = require("node:crypto");
  const body = "## Struktura projektu\nOld description\n";
  const hash = crypto.createHash("sha256").update(body).digest("hex");
  const legacy =
    "# Demo\n\n<!-- ppc:structure sha256=" +
    hash +
    " -->\n" +
    body +
    "<!-- /ppc:structure -->\nFooter\n";
  const updated = mergeStructureReadme(
    legacy,
    "## Struktura projektu\nPlain description\n",
  );
  assert.doesNotMatch(updated, /<!--|sha256|\*\*/);
  assert.match(updated, /Plain description/);
  assert.ok(updated.endsWith("Footer\n"));
  const edited = legacy.replace("Old description", "My manual description");
  assert.equal(mergeStructureReadme(edited, "replacement"), edited);
});

test("suggested project names use template prefix and the next highest sequence", async () => {
  const { suggestProjectName } = require("../out/wizard.js");
  const previous = mockVscode.workspace.fs.readDirectory;
  mockVscode.workspace.fs.readDirectory = async () => [
    ["python-project-minimal-01", 2],
    ["python-project-minimal-03", 2],
    ["python-project-data-science-99", 2],
  ];
  try {
    assert.equal(
      await suggestProjectName(Uri.file("/unused"), "minimal"),
      "python-project-minimal-04",
    );
    assert.equal(
      await suggestProjectName(Uri.file("/unused"), "package"),
      "python-project-package-01",
    );
  } finally {
    mockVscode.workspace.fs.readDirectory = previous;
  }
});
test("uv selection generates uv metadata, guide and hooks and survives module updates", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-uv-"));
  try {
    const [modules, templates] = await Promise.all([
      loadModules(resourceRoot),
      loadTemplates(resourceRoot),
    ]);
    const options = {
      parentUri: Uri.file(root),
      projectName: "uv-demo",
      packageName: "uv_demo",
      pythonVersion: "3.11",
      projectManager: "uv",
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
    const base = target.projectPath;
    const read = (name) => fs.readFile(path.join(base, name), "utf8");
    let manifest = parseManifest(await read(".python-project-creator.json"));
    assert.equal(manifest.projectManager, "uv");
    assert.match(await read("pyproject.toml"), /hatchling.build/);
    assert.doesNotMatch(
      await read("pyproject.toml"),
      /tool.poetry|poetry-core/,
    );
    assert.match(await read("docs/guides/uv.md"), /uv sync/);
    await assert.rejects(fs.stat(path.join(base, "docs/guides/poetry.md")), {
      code: "ENOENT",
    });
    const expanded = {
      ...options,
      modules: resolveModuleDependencies(["pre-commit", "pytest"], modules),
    };
    await updateGeneratedProject(
      target,
      manifest,
      expanded,
      expanded.modules.map((m) => m.id),
      undefined,
      false,
    );
    assert.match(
      await read(".pre-commit-config.yaml"),
      /entry: \.venv\/Scripts\/python\.exe -s -m ruff/,
    );
    assert.match(await read("docs/guides/pytest.md"), /uv run pytest/);
    assert.equal(
      parseManifest(await read(".python-project-creator.json")).projectManager,
      "uv",
    );
    assert.throws(
      () =>
        parseManifest(
          JSON.stringify({ ...manifest, projectManager: "unknown" }),
        ),
      /invalid/,
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});
