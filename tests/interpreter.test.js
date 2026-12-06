const {
  test,
  assert,
  fs,
  path,
  os,
  Module,
  Uri,
  mockVscode,
  renderVscodeSettings,
  output,
  sample,
} = require("./helpers/managerHarness.cjs")();

test("VS Code uses portable executable paths and receives the selected Conda executable", () => {
  const options = { modules: [], projectManager: "pdm" };
  assert.equal(
    JSON.parse(renderVscodeSettings({ kind: "windows" }, options))[
      "python.defaultInterpreterPath"
    ],
    "${workspaceFolder}/.venv/Scripts/python.exe",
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
    active = path.join(root, ".venv");
    await useProjectInterpreter(output);
    assert.equal(selected.length, 2);
    selected.pop();
    const manual = path.join(root, "manual.exe");
    await fs.writeFile(manual, "");
    active = manual;
    await useProjectInterpreter(output);
    assert.equal(selected.length, 1);
    await useProjectInterpreter(output, true);
    assert.equal(selected.length, 2);
    const trust = mockVscode.workspace.isTrusted;
    const event = mockVscode.workspace.onDidGrantWorkspaceTrust;
    let granted;
    let resolutions = 0;
    try {
      mockVscode.workspace.isTrusted = false;
      mockVscode.workspace.onDidGrantWorkspaceTrust = (callback) => {
        granted = callback;
        return { dispose() {} };
      };
      active = selected[0];
      const {
        registerProjectInterpreterSelection,
      } = require("../out/projectInterpreter");
      const originalActivate = mockVscode.extensions.getExtension;
      mockVscode.extensions.getExtension = () => ({
        activate: async () => ({
          environments: {
            getActiveEnvironmentPath: () => ({ path: active }),
            resolveEnvironment: async () => {
              resolutions++;
              return { path: active };
            },
            updateActiveEnvironmentPath: async (executable) =>
              selected.push(executable),
          },
        }),
      });
      registerProjectInterpreterSelection({ subscriptions: [] }, output);
      assert.equal(selected.length, 2);
      assert.equal(resolutions, 0);
      mockVscode.workspace.isTrusted = true;
      await granted();
      assert.equal(resolutions, 1);
      assert.equal(selected.length, 3);
      mockVscode.extensions.getExtension = originalActivate;
    } finally {
      mockVscode.workspace.isTrusted = trust;
      mockVscode.workspace.onDidGrantWorkspaceTrust = event;
    }
  } finally {
    mockVscode.workspace.workspaceFolders = folders;
    mockVscode.extensions = extensions;
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("Ruff receives an executable, not the environment directory, on Windows and WSL", () => {
  for (const manager of ["uv", "poetry", "pdm", "hatch", "conda"])
    for (const kind of ["windows", "wsl"]) {
      const settings = JSON.parse(
        renderVscodeSettings(
          { kind },
          { projectManager: manager, modules: [{ id: "ruff" }] },
        ),
      );
      const folder = manager === "conda" ? ".conda" : ".venv";
      const suffix =
        kind === "wsl"
          ? "/bin/python"
          : manager === "conda"
            ? "/python.exe"
            : "/Scripts/python.exe";
      assert.deepEqual(settings["ruff.interpreter"], [
        "${workspaceFolder}/" + folder + suffix,
      ]);
    }
  assert.equal(
    JSON.parse(renderVscodeSettings({ kind: "windows" }, { modules: [] }))[
      "ruff.interpreter"
    ],
    undefined,
  );
});
