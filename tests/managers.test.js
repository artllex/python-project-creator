const {
  test,
  assert,
  path,
  mockVscode,
  runProcess,
  managers,
  runPrefix,
  tooling,
  renderGuide,
  guideIdsForProject,
  renderPreCommitConfig,
  token,
  output,
} = require("./helpers/managerHarness.cjs")();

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
      renderPreCommitConfig(manager, { kind: "windows" }).includes(
        manager === "conda"
          ? ".conda/Library/bin/ruff.exe"
          : ".venv/Scripts/python.exe -s -m ruff",
      ),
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
