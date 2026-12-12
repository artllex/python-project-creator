const {
  test,
  assert,
  fs,
  path,
  Uri,
  driveQuickPick,
  mockVscode,
  loadModules,
  loadTemplates,
  resourceRoot,
  managers,
  tooling,
  choosePythonProvider,
  runProjectWizard,
} = require("./helpers/managerHarness.cjs")();

test("Python-provider picker returns only provider and selected path; Conda needs no extra prompt", async () => {
  mockVscode.window.showQuickPick = async () => ({ id: "conda" });
  mockVscode.window.showWarningMessage = async () => {
    throw new Error("unexpected prompt");
  };
  assert.deepEqual(await choosePythonProvider({ kind: "windows" }), {
    provider: "conda",
  });
  mockVscode.window.showQuickPick = async () => ({ id: "existing" });
  driveQuickPick(mockVscode, [
    { type: "input", value: "C:\\Python\\python.exe" },
    { type: "accept" },
  ]);
  assert.deepEqual(await choosePythonProvider({ kind: "windows" }), {
    provider: "existing",
    executable: "C:\\Python\\python.exe",
  });
  mockVscode.window.showQuickPick = async () => undefined;
  assert.equal(await choosePythonProvider({ kind: "windows" }), undefined);
});

test("ten-step wizard keeps editable generated name last and saves manager/provider", async () => {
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
  mockVscode.window.createOutputChannel = () => ({
    append() {},
    appendLine() {},
    dispose() {},
  });
  mockVscode.window.withProgress = async (_options, task) =>
    task(
      {},
      {
        isCancellationRequested: false,
        onCancellationRequested: () => ({ dispose() {} }),
      },
    );
  const tool = require("../out/tooling");
  const originalRun = tool.runTarget;
  tool.runTarget = async (_target, executable) => {
    assert.equal(executable, "C:\\Python\\python.exe");
    return {
      stdout: JSON.stringify({ executable, version: "3.12.8" }),
      stderr: "",
    };
  };
  const saved = [];
  const result = await runProjectWizard(
    {
      subscriptions: [],
      globalState: {
        get: (_k, f) => f,
        update: async (_k, value) => saved.push(value),
      },
    },
    templates,
    modules,
  );
  tool.runTarget = originalRun;
  assert.equal(result.pythonVersion, "3.12.8");
  assert.ok(!titles.some((t) => t.includes("Python version")));
  assert.equal(result.projectManager, "pdm");
  assert.ok(
    titles.findIndex((t) => t.includes("Project capabilities")) <
      titles.findIndex((t) => t.includes("Python manager")),
  );
  assert.equal(result.pythonProvider, "existing");
  assert.equal(result.projectName, "python-project-minimal-05");
  assert.ok(titles.at(-1).includes("Step 10: Project setup"));
  assert.ok(titles.some((t) => t.includes("Step 7: Python manager")));
  assert.equal(
    saved.find((value) => value.pythonProvider).pythonProvider,
    "existing",
  );
  assert.ok(
    titles.findIndex((t) => t.includes("Step 7: Python manager")) <
      titles.findIndex((t) => t.includes("Step 9: Project manager")),
  );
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

test("executable picker handles selection, Browse, pasted paths, invalid input and cancellation", async () => {
  const { chooseExecutable } = require("../out/executablePicker");
  driveQuickPick(mockVscode, [
    { type: "select", predicate: (x) => x.action === "known" },
    { type: "accept" },
  ]);
  assert.equal(
    await chooseExecutable({ kind: "windows" }, "Conda", [
      "C:/Conda/Scripts/conda.exe",
    ]),
    "C:/Conda/Scripts/conda.exe",
  );
  mockVscode.window.showOpenDialog = async () => [
    Uri.file("C:/My Python/python.exe"),
  ];
  driveQuickPick(mockVscode, [
    { type: "select", predicate: (x) => x.action === "browse" },
    { type: "accept" },
  ]);
  assert.equal(
    await chooseExecutable({ kind: "windows" }, "Python"),
    "C:/My Python/python.exe",
  );
  driveQuickPick(
    mockVscode,
    [
      { type: "input", value: "relative" },
      { type: "accept" },
      { type: "inspect", run: (p) => assert.match(p.title, /full path/) },
      { type: "input", value: "/usr/bin/python3" },
      { type: "accept" },
    ],
    (p) => assert.ok(!p.items.some((x) => x.action === "browse")),
  );
  assert.equal(
    await chooseExecutable({ kind: "wsl", distroName: "Ubuntu" }, "Python"),
    "/usr/bin/python3",
  );
  driveQuickPick(mockVscode, [{ type: "hide" }]);
  assert.equal(
    await chooseExecutable({ kind: "windows" }, "Python"),
    undefined,
  );
  mockVscode.window.showOpenDialog = async () => undefined;
  driveQuickPick(mockVscode, [
    { type: "select", predicate: (x) => x.action === "browse" },
    { type: "accept" },
  ]);
  assert.equal(
    await chooseExecutable({ kind: "windows" }, "Python"),
    undefined,
  );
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
      assert.equal(await choosePythonProvider({ kind: "windows" }), undefined);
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
