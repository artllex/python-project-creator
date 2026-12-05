const {
  test,
  assert,
  highestVersion,
  isInterpreterPath,
  resolvePython,
  tooling,
  token,
  output,
} = require("./helpers/managerHarness.cjs")();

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
