const {
  test,
  assert,
  fs,
  path,
  Uri,
  driveQuickPick,
  mockVscode,
  runProcess,
  loadModules,
  loadTemplates,
  resourceRoot,
  managers,
  compatibleManagers,
  tooling,
  planCondaSpecification,
  nativeRequirement,
  condaRequirements,
  runProjectWizard,
  token,
  output,
} = require("./helpers/managerHarness.cjs")();

test("Conda owns both roles; other providers combine with any virtualenv project manager", () => {
  for (const manager of managers)
    for (const provider of [...managers, "existing"])
      assert.equal(
        compatibleManagers(provider, manager),
        (provider === "conda") === (manager === "conda"),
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
  driveQuickPick(
    mockVscode,
    [{ type: "input", value: "C:/ppc-test/conda.exe" }, { type: "accept" }],
    () => {
      prompts++;
    },
  );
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
    assert.ok(!options.title.includes("Step 9: Project manager"));
    if (options.canPickMany) return [];
    if (options.title.includes("Editor setup")) return items[0];
    if (options.title.includes("Project preset"))
      return items.find((item) => item.template?.id === "minimal");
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
  assert.ok(titles.at(-1).includes("Step 10: Project setup"));
  assert.ok(titles.some((t) => t.includes("Step 7: Python manager")));
  assert.equal(
    saved.find((value) => value.pythonProvider).pythonProvider,
    "conda",
  );
  assert.ok(!titles.some((t) => t.includes("Step 9: Project manager")));
});
