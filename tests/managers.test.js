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
  ConfigurationTarget: { Global: 1 },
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
// Adapt existing wizard test choices to QuickPick input events.
mockVscode.window.createQuickPick = () => {
  let accept, hide;
  const picker = {
    items: [],
    selectedItems: [],
    value: "",
    onDidAccept: (f) => {
      accept = f;
    },
    onDidHide: (f) => {
      hide = f;
    },
    dispose() {},
    show() {
      Promise.resolve()
        .then(async () => {
          const chosen = await mockVscode.window.showQuickPick(
            [...picker.items, { action: "type" }],
            { title: picker.title },
          );
          if (!chosen) {
            hide();
            return;
          }
          if (chosen.action === "type" || chosen.id === "existing") {
            picker.value = await mockVscode.window.showInputBox({
              title: picker.title,
              validateInput: (v) =>
                v === "python" ||
                (picker.placeholder?.includes("Linux") && !v.startsWith("/"))
                  ? "Enter the full path in the target environment."
                  : undefined,
            });
            if (!picker.value) {
              hide();
              return;
            }
          } else picker.selectedItems = [chosen];
          accept();
        })
        .catch((error) => {
          hide();
          throw error;
        });
    },
  };
  return picker;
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
const { managers, runPrefix } = require("../out/managerPolicy");
const {
  highestVersion,
  compatibleManagers,
  isInterpreterPath,
  resolvePython,
} = require("../out/pythonProviders");
const tooling = require("../out/tooling");
const { choosePythonProvider } = require("../out/pythonManagerWizard");
const {
  planCondaSpecification,
  nativeRequirement,
  condaRequirements,
} = require("../out/condaEnvironment");
const { renderGuide, guideIdsForProject } = require("../out/guideContent");
const {
  renderPyproject,
  renderReadme,
  renderVscodeSettings,
  renderPreCommitConfig,
} = require("../out/render");
const { runProjectWizard } = require("../out/wizard");
const token = {
  isCancellationRequested: false,
  onCancellationRequested: () => ({ dispose() {} }),
};
const output = { append() {}, appendLine() {} };
const sample = {
  schemaVersion: 1,
  projectName: "demo",
  packageName: "demo",
  templateId: "minimal",
  templateLabel: "Minimal",
  profile: "custom",
  modules: [],
  pythonRequested: "3.11",
  pythonResolved: "3.11.15",
};

test("provider catalogues select stable highest matching patch and fail closed for absent exact versions", () => {
  assert.equal(
    highestVersion(
      ["3.11.9", "3.11.15", "3.12.1", "3.11.15rc1", "3.11.15.1"],
      "3.11",
    ),
    "3.11.15",
  );
  assert.equal(highestVersion(["3.11.9", "3.11.15"], "3.11.9"), "3.11.9");
  assert.throws(() => highestVersion(["3.11.15"], "3.11.14"));
});

test("Conda owns both roles; other providers combine with any virtualenv project manager", () => {
  for (const manager of managers)
    for (const provider of [...managers, "existing"])
      assert.equal(
        compatibleManagers(provider, manager),
        (provider === "conda") === (manager === "conda"),
      );
});

test("interpreter paths belong to their target environment", () => {
  assert.equal(
    isInterpreterPath("C:\\Python\\python.exe", { kind: "windows" }),
    true,
  );
  assert.equal(isInterpreterPath("/usr/bin/python3", { kind: "wsl" }), true);
  assert.equal(isInterpreterPath("python", { kind: "windows" }), false);
  assert.equal(
    isInterpreterPath("C:\\Python\\python.exe", { kind: "wsl" }),
    false,
  );
  assert.equal(
    tooling.environmentPython(
      { kind: "windows", projectPath: "C:\\demo" },
      "conda",
    ),
    "C:\\demo\\.conda\\python.exe",
  );
  assert.equal(
    tooling.environmentPython({ kind: "wsl", linuxPath: "/tmp/demo" }, "conda"),
    "/tmp/demo/.conda/bin/python",
  );
});

test("manifest validates new managers, paths, provider selection and legacy defaults", () => {
  assert.deepEqual(parseManifest(JSON.stringify(sample)), sample);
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

test("recorded interpreter is reused without provider catalogue lookup or patch upgrade", async () => {
  const original = tooling.runTarget;
  const calls = [];
  tooling.runTarget = async (_target, command, args) => {
    calls.push([command, args]);
    return {
      stdout: JSON.stringify({
        executable: "C:\\Python\\python.exe",
        version: "3.11.15",
      }),
      stderr: "",
      exitCode: 0,
    };
  };
  try {
    const result = await resolvePython(
      {
        projectManager: "pdm",
        pythonProvider: "pdm",
        pythonExecutable: "C:\\Python\\python.exe",
      },
      "3.11.15",
      { kind: "windows" },
      output,
      token,
    );
    assert.equal(result.resolvedVersion, "3.11.15");
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], "C:\\Python\\python.exe");
    await assert.rejects(
      resolvePython(
        {
          projectManager: "pdm",
          pythonProvider: "pdm",
          pythonExecutable: "C:\\Python\\python.exe",
        },
        "3.11.14",
        { kind: "windows" },
        output,
        token,
      ),
      /does not match/,
    );
  } finally {
    tooling.runTarget = original;
  }
});

test("Python-provider picker confirms Conda coupling, supports cancellation and full existing paths", async () => {
  mockVscode.window.showQuickPick = async () => ({ id: "conda" });
  mockVscode.window.showWarningMessage = async () => undefined;
  assert.equal(
    await choosePythonProvider("uv", { kind: "windows" }),
    undefined,
  );
  mockVscode.window.showWarningMessage = async () => "Use Conda for both";
  assert.deepEqual(await choosePythonProvider("uv", { kind: "windows" }), {
    manager: "conda",
    provider: "conda",
  });
  mockVscode.window.showQuickPick = async (_items, options) =>
    options.title === "Existing Python interpreter"
      ? { action: "type" }
      : { id: "existing" };
  mockVscode.window.showInputBox = async (options) => {
    assert.equal(
      options.validateInput("python"),
      "Enter the full path in the target environment.",
    );
    return "C:\\Python\\python.exe";
  };
  assert.deepEqual(await choosePythonProvider("pdm", { kind: "windows" }), {
    manager: "pdm",
    provider: "existing",
    executable: "C:\\Python\\python.exe",
  });
  mockVscode.window.showQuickPick = async () => undefined;
  assert.equal(
    await choosePythonProvider("uv", { kind: "windows" }),
    undefined,
  );
});

test("Conda preserves manual YAML comments, constraints, pip entries and unrelated keys idempotently", async () => {
  const source =
    "# manual YAML\nchannels: [conda-forge]\ndependencies:\n  - python=3.11.15\n  - ruff>=0.9 # user constraint\n  - pip:\n      - httpx>=0.27 # keep PyPI constraint\nvariables:\n  CUSTOM: value\nname: retained\n";
  const lookups = [];
  const available = async (r) => {
    lookups.push(r);
    return true;
  };
  const result = await planCondaSpecification(
    source,
    ["ruff", "httpx", "pytest"],
    "3.11.15",
    available,
    async () => false,
  );
  assert.match(result, /# manual YAML/);
  assert.match(result, /ruff>=0.9 # user constraint/);
  assert.match(result, /httpx>=0.27 # keep PyPI constraint/);
  assert.match(result, /CUSTOM: value/);
  assert.match(result, /name: retained/);
  assert.match(result, /PYTHONNOUSERSITE: "1"/);
  assert.deepEqual(lookups, ["pytest"]);
  assert.equal(
    await planCondaSpecification(
      result,
      ["ruff", "httpx", "pytest"],
      "3.11.15",
      available,
      async () => false,
    ),
    result,
  );
});

test("Conda rejects malformed YAML, conflicting pins/channels and denied PyPI fallback", async () => {
  for (const source of [
    "[broken",
    "channels: [defaults]\ndependencies: []",
    "channels: [conda-forge]\ndependencies: [python=3.12.1]",
    "channels: [conda-forge]\ndependencies: []\nvariables: {PYTHONNOUSERSITE: 0}",
  ])
    await assert.rejects(
      planCondaSpecification(
        source,
        [],
        "3.11.15",
        async () => true,
        async () => true,
      ),
    );
  await assert.rejects(
    planCondaSpecification(
      "channels: [conda-forge]\ndependencies: []",
      ["httpx[http2]"],
      "3.11.15",
      async () => false,
      async () => false,
    ),
    /not approved/,
  );
  const result = await planCondaSpecification(
    "channels: [conda-forge]\ndependencies: []",
    ["httpx[http2]"],
    "3.11.15",
    async () => false,
    async (req) => {
      assert.deepEqual(req, ["httpx[http2]"]);
      return true;
    },
  );
  assert.match(result, /httpx\[http2\]/);
});

test("Conda maps the build distribution, defers markers/extras to pip and expands nested dev groups", () => {
  assert.equal(nativeRequirement("build>=1"), "python-build>=1");
  assert.equal(nativeRequirement("pandas >=2, <3"), "pandas>=2,<3");
  assert.equal(nativeRequirement("httpx[http2]"), undefined);
  assert.equal(
    nativeRequirement('importlib-metadata; python_version < "3.11"'),
    undefined,
  );
  const source =
    '[project]\ndependencies=["httpx"]\n[dependency-groups]\ndev=[{include-group="lint"},"pytest"]\nlint=["ruff"]\n';
  assert.deepEqual(condaRequirements(source), ["httpx", "ruff", "pytest"]);
  assert.throws(
    () =>
      condaRequirements(
        source.replace('lint=["ruff"]', 'lint=[{include-group="dev"}]'),
      ),
    /Cyclic/,
  );
});

test("all manager/module guides and hooks use selected environment commands and real paths", () => {
  const modules = [
    "ruff",
    "pytest",
    "mypy",
    "pre-commit",
    "jupyter",
    "quarto",
    "sqlalchemy",
  ];
  for (const manager of managers) {
    const options = {
      projectName: "demo",
      packageName: "demo",
      pythonVersion: "3.11",
      projectManager: manager,
      pythonProvider: manager,
    };
    const ids = guideIdsForProject(modules, true, manager, manager);
    assert.ok(ids.includes(manager === "uv" ? "uv-project" : manager));
    assert.ok(ids.includes(manager === "uv" ? "uv-python" : "python"));
    for (const id of ids) {
      const content = renderGuide(id, options);
      assert.ok(content.length > 120);
      if (manager !== "poetry")
        assert.doesNotMatch(content, /poetry (run|install|add)/);
      if (manager === "conda") assert.doesNotMatch(content, /\.venv/);
    }
    assert.match(
      renderGuide("ruff", options),
      new RegExp(
        runPrefix(manager).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") +
          " ruff check",
      ),
    );
    assert.ok(
      renderPreCommitConfig(manager).includes(runPrefix(manager) + " ruff"),
    );
  }
  assert.match(
    renderGuide("hatch", {
      projectName: "demo",
      packageName: "demo",
      pythonVersion: "3.11",
      projectManager: "hatch",
    }),
    /locking/,
  );
});

test("nine-step wizard keeps editable generated name last and saves manager/provider", async () => {
  const [modules, templates] = await Promise.all([
    loadModules(resourceRoot),
    loadTemplates(resourceRoot),
  ]);
  const titles = [];
  const parent = Uri.file(
    path.resolve(__dirname, "..", ".runtime-tests", "wizard-unit"),
  );
  mockVscode.workspace.getConfiguration = () => ({
    get: (_key, fallback) => fallback,
  });
  mockVscode.workspace.fs.readDirectory = async () => [
    ["python-project-minimal-02", 2],
    ["python-project-minimal-04", 2],
  ];
  mockVscode.window.showOpenDialog = async (options) => {
    titles.push(options.title);
    return [parent];
  };
  mockVscode.window.showQuickPick = async (items, options) => {
    titles.push(options.title);
    if (
      options.title === "Existing Python interpreter" ||
      options.title === "Conda executable"
    )
      return items.find((i) => i.action === "type");
    if (options.canPickMany) return [];
    if (options.title.includes("template"))
      return items.find((item) => item.template.id === "minimal");
    if (options.title.includes("Project manager")) {
      assert.deepEqual(
        items.map((i) => i.id),
        managers,
      );
      return items.find((i) => i.id === "pdm");
    }
    if (options.title.includes("Python manager"))
      return items.find((i) => i.id === "existing");
    if (options.title.includes("Development tooling"))
      return items.find((i) => i.profile === "custom");
    throw Error(options.title);
  };
  mockVscode.window.showInputBox = async (options) => {
    if (options.title === "Existing Python interpreter")
      return "C:\\Python\\python.exe";
    titles.push(options.title);
    if (options.title.includes("Project name")) {
      assert.equal(options.value, "python-project-minimal-05");
      return options.value;
    }
    return "3.11";
  };
  const saved = [];
  const result = await runProjectWizard(
    {
      globalState: {
        get: (_k, f) => f,
        update: async (_k, value) => saved.push(value),
      },
    },
    templates,
    modules,
  );
  assert.equal(result.projectManager, "pdm");
  assert.equal(result.pythonProvider, "existing");
  assert.equal(result.projectName, "python-project-minimal-05");
  assert.ok(titles.at(-1).includes("Step 9: Project name"));
  assert.ok(titles.some((t) => t.includes("Step 4: Python manager")));
  assert.equal(saved[0].pythonProvider, "existing");
  assert.ok(
    titles.findIndex((t) => t.includes("Step 4: Python manager")) <
      titles.findIndex((t) => t.includes("Step 5: Project manager")),
  );
});

test("Poetry reuses a managed interpreter already in its catalogue without a failing reinstall", async () => {
  const originalRun = tooling.runTarget,
    originalEnsure = tooling.ensureTool;
  const calls = [];
  tooling.ensureTool = async () => "poetry";
  tooling.runTarget = async (_target, command, args) => {
    calls.push([command, args]);
    if (command === "poetry")
      return {
        stdout:
          "3.11.14 CPython Poetry C:/Python with spaces/python.exe\n3.11.14 CPython Poetry Available for download\n",
        stderr: "",
        exitCode: 0,
      };
    return {
      stdout: JSON.stringify({
        executable: "C:/Python with spaces/python.exe",
        version: "3.11.14",
      }),
      stderr: "",
      exitCode: 0,
    };
  };
  try {
    const result = await resolvePython(
      { projectManager: "poetry", pythonProvider: "poetry" },
      "3.11",
      { kind: "windows" },
      output,
      token,
    );
    assert.equal(result.resolvedVersion, "3.11.14");
    assert.equal(
      calls.filter(([, args]) => args.includes("install")).length,
      0,
    );
  } finally {
    tooling.runTarget = originalRun;
    tooling.ensureTool = originalEnsure;
  }
});

test("Conda native build name remains idempotent", async () => {
  const first = await planCondaSpecification(
    "channels: [conda-forge]\ndependencies: []",
    ["build"],
    "3.11.15",
    async () => true,
    async () => false,
  );
  assert.match(first, /python-build/);
  assert.equal(
    await planCondaSpecification(
      first,
      ["build"],
      "3.11.15",
      async () => {
        throw Error("must not query again");
      },
      async () => false,
    ),
    first,
  );
});

test("configured tool failures do not silently substitute another executable", async () => {
  mockVscode.workspace.getConfiguration = () => ({
    get: () => ({ "windows.pdm": "C:\\explicit\\pdm.exe" }),
  });
  // Exercise an absent explicit full path; the UI must not offer a substitute.
  try {
    await assert.rejects(
      tooling.ensureTool("pdm", { kind: "windows" }, output, token),
    );
  } finally {
    mockVscode.workspace.getConfiguration = () => ({
      get: (_key, fallback) => fallback,
    });
  }
});

test("unsupported Hatch versions are rejected before creating project files", () => {
  const { assertToolVersion } = require("../out/managerPolicy");
  assert.throws(
    () => assertToolVersion("hatch", "Hatch, version 1.17.2"),
    /1.18.2/,
  );
  assert.throws(
    () => assertToolVersion("hatch", "Hatch, version 1.18.1"),
    /1.18.2/,
  );
  assertToolVersion("hatch", "Hatch, version 1.18.2");
  assertToolVersion("hatch", "Hatch, version 2.0.0");
});

test("production hooks use relative project interpreters without requiring manager CLI on PATH", () => {
  for (const manager of managers)
    for (const kind of ["windows", "wsl"]) {
      const content = renderPreCommitConfig(manager, { kind });
      const folder = manager === "conda" ? ".conda" : ".venv";
      assert.ok(
        content.includes(
          manager === "conda"
            ? kind === "wsl"
              ? ".conda/bin/ruff"
              : ".conda/Library/bin/ruff.exe"
            : folder +
                (kind === "wsl" ? "/bin/python" : "/Scripts/python.exe") +
                " -s -m ruff",
        ),
      );
      assert.ok(!content.includes(runPrefix(manager) + " ruff"));
    }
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

test("selected Conda executable is reused and revalidated without a second prompt", async () => {
  const runner = require("../out/processRunner");
  const original = runner.runProcess;
  const warning = mockVscode.window.showWarningMessage,
    input = mockVscode.window.showInputBox;
  const config = mockVscode.workspace.getConfiguration;
  let prompts = 0,
    checks = 0;
  mockVscode.workspace.getConfiguration = () => ({
    get: (_key, fallback) => fallback,
  });
  mockVscode.window.showWarningMessage = async () => "Select executable";
  mockVscode.window.showInputBox = async () => {
    prompts++;
    return "C:/ppc-test/conda.exe";
  };
  runner.runProcess = async (command) => {
    if (command === "C:/ppc-test/conda.exe") {
      checks++;
      return { stdout: "conda 26.9.4", stderr: "", exitCode: 0 };
    }
    throw new runner.ProcessExecutionError("not found", {
      stdout: "",
      stderr: "",
      exitCode: 127,
    });
  };
  try {
    assert.equal(
      await tooling.ensureTool("conda", { kind: "windows" }, output, token),
      "C:/ppc-test/conda.exe",
    );
    assert.equal(
      await tooling.ensureTool("conda", { kind: "windows" }, output, token),
      "C:/ppc-test/conda.exe",
    );
    assert.equal(prompts, 1);
    assert.equal(checks, 2);
  } finally {
    runner.runProcess = original;
    mockVscode.window.showWarningMessage = warning;
    mockVscode.window.showInputBox = input;
    mockVscode.workspace.getConfiguration = config;
  }
});

test("Conda provider skips project manager selection and saves both Conda roles", async () => {
  const [modules, templates] = await Promise.all([
    loadModules(resourceRoot),
    loadTemplates(resourceRoot),
  ]);
  const titles = [];
  const parent = Uri.file(
    path.resolve(__dirname, "..", ".runtime-tests", "wizard-unit"),
  );
  mockVscode.workspace.getConfiguration = () => ({
    get: (_key, fallback) => fallback,
  });
  mockVscode.workspace.fs.readDirectory = async () => [
    ["python-project-minimal-02", 2],
    ["python-project-minimal-04", 2],
  ];
  mockVscode.window.showOpenDialog = async (options) => {
    titles.push(options.title);
    return [parent];
  };
  mockVscode.window.showQuickPick = async (items, options) => {
    titles.push(options.title);
    assert.ok(!options.title.includes("Step 5: Project manager"));
    if (options.canPickMany) return [];
    if (options.title.includes("template"))
      return items.find((item) => item.template.id === "minimal");
    if (options.title.includes("Project manager")) {
      assert.deepEqual(
        items.map((i) => i.id),
        managers,
      );
      return items.find((i) => i.id === "pdm");
    }
    if (options.title.includes("Python manager")) {
      const item = items.find((i) => i.id === "conda");
      assert.match(item.description, /both Python and project/);
      return item;
    }
    if (options.title.includes("Development tooling"))
      return items.find((i) => i.profile === "custom");
    throw Error(options.title);
  };
  mockVscode.window.showInputBox = async (options) => {
    if (options.title === "Existing Python interpreter")
      return "C:\\Python\\python.exe";
    titles.push(options.title);
    if (options.title.includes("Project name")) {
      assert.equal(options.value, "python-project-minimal-05");
      return options.value;
    }
    return "3.11";
  };
  const saved = [];
  const result = await runProjectWizard(
    {
      globalState: {
        get: (_k, f) => f,
        update: async (_k, value) => saved.push(value),
      },
    },
    templates,
    modules,
  );
  assert.equal(result.projectManager, "conda");
  assert.equal(result.pythonProvider, "conda");
  assert.equal(result.projectName, "python-project-minimal-05");
  assert.ok(titles.at(-1).includes("Step 9: Project name"));
  assert.ok(titles.some((t) => t.includes("Step 4: Python manager")));
  assert.equal(saved[0].pythonProvider, "conda");
  assert.ok(!titles.some((t) => t.includes("Step 5: Project manager")));
});

test("installation mode command saves global choice and cancellation preserves settings", async () => {
  const {
    toolInstallationMode,
    configureToolInstallation,
  } = require("../out/toolInstallation");
  const config = mockVscode.workspace.getConfiguration,
    pick = mockVscode.window.showQuickPick;
  const writes = [];
  mockVscode.ConfigurationTarget = { Global: 1 };
  mockVscode.workspace.getConfiguration = () => ({
    get: () => "direct",
    update: async (...args) => writes.push(args),
  });
  try {
    assert.equal(toolInstallationMode(), "direct");
    mockVscode.window.showQuickPick = async (items) =>
      items.find((x) => x.id === "uv");
    await configureToolInstallation();
    assert.deepEqual(writes, [["toolInstallationMode", "uv", 1]]);
    mockVscode.window.showQuickPick = async () => undefined;
    await configureToolInstallation();
    assert.equal(writes.length, 1);
  } finally {
    mockVscode.workspace.getConfiguration = config;
    mockVscode.window.showQuickPick = pick;
  }
});

test("missing manager follows direct or uv mode and cancel never installs", async () => {
  const runner = require("../out/processRunner"),
    direct = require("../out/directToolInstaller");
  const originalRun = runner.runProcess,
    originalInstall = direct.installDirectTool;
  const config = mockVscode.workspace.getConfiguration,
    warning = mockVscode.window.showWarningMessage;
  const log = [];
  let mode = "direct";
  mockVscode.workspace.getConfiguration = () => ({
    get: (key, fallback) => (key === "toolInstallationMode" ? mode : fallback),
  });
  runner.runProcess = async (command, args) => {
    log.push([command, args]);
    if (command === "C:/direct-test/hatch.exe")
      return { stdout: "Hatch 1.18.2", stderr: "", exitCode: 0 };
    throw new runner.ProcessExecutionError("missing", {
      stdout: "",
      stderr: "",
      exitCode: 127,
    });
  };
  direct.installDirectTool = async (id) => {
    assert.equal(id, "hatch");
    return "C:/direct-test/hatch.exe";
  };
  try {
    mockVscode.window.showWarningMessage = async (_m, _o, ...choices) => {
      assert.deepEqual(choices, [
        "Install Hatch directly",
        "Select executable",
      ]);
      return choices[0];
    };
    assert.equal(
      await tooling.ensureTool("hatch", { kind: "windows" }, output, token),
      "C:/direct-test/hatch.exe",
    );
    assert.ok(!log.some(([command]) => command === "uv"));
    mode = "uv";
    mockVscode.window.showWarningMessage = async (_m, _o, ...choices) => {
      assert.deepEqual(choices, ["Install with uv", "Select executable"]);
      return undefined;
    };
    await assert.rejects(
      tooling.ensureTool("pdm", { kind: "windows" }, output, token),
      /unavailable/,
    );
    assert.ok(!log.some(([, args]) => args.includes("install")));
  } finally {
    runner.runProcess = originalRun;
    direct.installDirectTool = originalInstall;
    mockVscode.workspace.getConfiguration = config;
    mockVscode.window.showWarningMessage = warning;
  }
});

test("executable picker supports detected entries, Windows browsing and WSL typed paths", async () => {
  const { chooseExecutable } = require("../out/executablePicker");
  const pick = mockVscode.window.showQuickPick,
    open = mockVscode.window.showOpenDialog,
    input = mockVscode.window.showInputBox;
  try {
    mockVscode.window.showQuickPick = async (items) =>
      items.find((item) => item.action === "known");
    assert.equal(
      await chooseExecutable({ kind: "windows" }, "Conda", [
        "C:/Conda/Scripts/conda.exe",
      ]),
      "C:/Conda/Scripts/conda.exe",
    );
    mockVscode.window.showQuickPick = async (items) =>
      items.find((x) => x.action === "browse");
    mockVscode.window.showOpenDialog = async () => [
      Uri.file("C:/Python/python.exe"),
    ];
    assert.equal(
      await chooseExecutable({ kind: "windows" }, "Python"),
      "C:/Python/python.exe",
    );
    mockVscode.window.showQuickPick = async (items) => {
      assert.ok(!items.some((x) => x.action === "browse"));
      return items.find((x) => x.action === "type");
    };
    mockVscode.window.showInputBox = async (options) => {
      assert.ok(options.validateInput("C:/Python/python.exe"));
      return "/usr/bin/python3";
    };
    assert.equal(
      await chooseExecutable({ kind: "wsl", distroName: "Ubuntu" }, "Python"),
      "/usr/bin/python3",
    );
    mockVscode.window.showQuickPick = async () => undefined;
    assert.equal(
      await chooseExecutable({ kind: "windows" }, "Conda"),
      undefined,
    );
  } finally {
    mockVscode.window.showQuickPick = pick;
    mockVscode.window.showOpenDialog = open;
    mockVscode.window.showInputBox = input;
  }
});

test("VS Code uses portable environment folders and receives the selected Conda executable", () => {
  const options = { modules: [], projectManager: "pdm" };
  assert.equal(
    JSON.parse(renderVscodeSettings({ kind: "windows" }, options))[
      "python.defaultInterpreterPath"
    ],
    "${workspaceFolder}/.venv",
  );
  assert.equal(
    JSON.parse(
      renderVscodeSettings(
        { kind: "windows" },
        {
          ...options,
          projectManager: "conda",
          condaExecutable: "C:/Conda/conda.exe",
        },
      ),
    )["python.condaPath"],
    "C:/Conda/conda.exe",
  );
});

test("project interpreter selection repairs missing choice and preserves valid manual selection", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-interpreter-api-"));
  const folders = mockVscode.workspace.workspaceFolders,
    extensions = mockVscode.extensions;
  let active = "C:/missing-python/python.exe";
  const selected = [];
  mockVscode.extensions = {
    getExtension: () => ({
      activate: async () => ({
        environments: {
          getActiveEnvironmentPath: () => ({ path: active }),
          updateActiveEnvironmentPath: async (executable) =>
            selected.push(executable),
        },
      }),
    }),
  };
  const previousLoader = Module._load;
  Module._load = function (request, ...args) {
    return request === "vscode"
      ? mockVscode
      : previousLoader.call(this, request, ...args);
  };
  const { useProjectInterpreter } = require("../out/projectInterpreter");
  Module._load = previousLoader;
  try {
    await fs.mkdir(path.join(root, ".venv", "Scripts"), { recursive: true });
    await fs.writeFile(path.join(root, ".venv", "Scripts", "python.exe"), "");
    await fs.writeFile(
      path.join(root, ".python-project-creator.json"),
      JSON.stringify(sample),
    );
    mockVscode.workspace.workspaceFolders = [{ uri: Uri.file(root) }];
    await useProjectInterpreter(output);
    assert.equal(selected.length, 1);
    const manual = path.join(root, "manual.exe");
    await fs.writeFile(manual, "");
    active = manual;
    await useProjectInterpreter(output);
    assert.equal(selected.length, 1);
    await useProjectInterpreter(output, true);
    assert.equal(selected.length, 2);
  } finally {
    mockVscode.workspace.workspaceFolders = folders;
    mockVscode.extensions = extensions;
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("Existing Python stays first, followed by uv and the fixed manager order", async () => {
  const original = mockVscode.window.showQuickPick;
  try {
    for (const last of [undefined, "conda", "hatch", "uv", "existing"]) {
      mockVscode.window.showQuickPick = async (items) => {
        assert.deepEqual(
          items.map((item) => item.id),
          ["existing", "uv", "poetry", "pdm", "hatch", "conda"],
        );
        return undefined;
      };
      assert.equal(
        await choosePythonProvider(undefined, { kind: "windows" }, last),
        undefined,
      );
    }
  } finally {
    mockVscode.window.showQuickPick = original;
  }
});

test("executable field accepts pasted paths directly and keeps Browse below it", async () => {
  const { chooseExecutable } = require("../out/executablePicker");
  const original = mockVscode.window.createQuickPick;
  try {
    mockVscode.window.createQuickPick = () => {
      let accept;
      const picker = {
        items: [],
        value: "",
        selectedItems: [],
        onDidAccept: (f) => {
          accept = f;
        },
        onDidHide() {},
        dispose() {},
        show() {
          assert.equal(picker.items[0].action, "browse");
          assert.equal(picker.items[0].alwaysShow, true);
          assert.ok(!picker.items.some((x) => x.action === "type"));
          picker.value = '"C:/My Python/python.exe"';
          accept();
        },
      };
      return picker;
    };
    assert.equal(
      await chooseExecutable({ kind: "windows" }, "Python"),
      "C:/My Python/python.exe",
    );
  } finally {
    mockVscode.window.createQuickPick = original;
  }
});
