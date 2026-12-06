const h = require("./helpers/managerHarness.cjs")();
const { test, assert, fs, path, os, Uri, mockVscode, output, sample } = h;
const { withVscode } = require("./helpers/vscode.cjs");
const { useProjectInterpreter } = withVscode(mockVscode, () =>
  require("../out/projectInterpreter"),
);
test("modern environment assignment resolves first, confirms selection, deduplicates and never writes legacy path", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-env-api-"));
  const before = {
    extensions: mockVscode.extensions,
    folders: mockVscode.workspace.workspaceFolders,
    config: mockVscode.workspace.getConfiguration,
  };
  try {
    await fs.mkdir(path.join(root, ".venv/Scripts"), { recursive: true });
    await fs.writeFile(path.join(root, ".venv/Scripts/python.exe"), "");
    await fs.writeFile(
      path.join(root, ".python-project-creator.json"),
      JSON.stringify(sample),
    );
    mockVscode.workspace.workspaceFolders = [{ uri: Uri.file(root) }];
    mockVscode.workspace.getConfiguration = () => ({
      get: (_key, fallback) => fallback,
      inspect: () => undefined,
    });
    let selected,
      unavailable = false,
      delayed = false;
    const calls = [];
    const env = {
      envId: { id: "local" },
      execInfo: {
        run: { executable: path.join(root, ".venv/Scripts/python.exe") },
      },
    };
    const modern = {
      resolveEnvironment: async (uri) => {
        assert.ok(uri.fsPath.endsWith("python.exe"));
        calls.push("resolve");
        return unavailable || delayed ? undefined : env;
      },
      refreshEnvironments: async (uri) => {
        assert.equal(uri.fsPath, root);
        calls.push("refresh");
        delayed = false;
      },
      getEnvironment: async () => selected,
      setEnvironment: async (uri, value) => {
        assert.equal(uri.fsPath, root);
        calls.push("set");
        selected = value;
      },
    };
    mockVscode.extensions = {
      getExtension: (id) => ({
        activate: async () =>
          id === "ms-python.python"
            ? {
                environments: {
                  getActiveEnvironmentPath: () => undefined,
                  updateActiveEnvironmentPath: async () =>
                    assert.fail("Legacy path must not be written"),
                },
              }
            : modern,
      }),
    };
    await Promise.all([
      useProjectInterpreter(output),
      useProjectInterpreter(output),
    ]);
    assert.deepEqual(calls, ["resolve", "set"]);
    await useProjectInterpreter(output);
    assert.equal(calls.filter((v) => v === "set").length, 1);
    selected = undefined;
    delayed = true;
    calls.length = 0;
    await useProjectInterpreter(output);
    assert.deepEqual(calls, ["resolve", "refresh", "resolve", "set"]);
    selected = undefined;
    unavailable = true;
    calls.length = 0;
    const lines = [];
    await useProjectInterpreter({ appendLine: (s) => lines.push(s) });
    assert.ok(lines.some((s) => s.includes("could not resolve")));
    assert.ok(!calls.includes("set"));
    unavailable = false;
    selected = undefined;
    const records = new Map();
    const grant = mockVscode.workspace.onDidGrantWorkspaceTrust;
    mockVscode.workspace.onDidGrantWorkspaceTrust = () => ({ dispose() {} });
    try {
      const {
        registerProjectInterpreterSelection,
      } = require("../out/projectInterpreter");
      registerProjectInterpreterSelection(
        {
          subscriptions: [],
          workspaceState: {
            get: (key) => records.get(key),
            update: async (key, value) => records.set(key, value),
          },
        },
        output,
      );
      await useProjectInterpreter(output);
      assert.equal(selected.envId.id, "local");
      selected = { ...env, envId: { id: "manual-choice" } };
      await useProjectInterpreter(output);
      assert.equal(selected.envId.id, "manual-choice");
      await useProjectInterpreter(output, true);
      assert.equal(selected.envId.id, "local");
    } finally {
      mockVscode.workspace.onDidGrantWorkspaceTrust = grant;
    }
  } finally {
    mockVscode.extensions = before.extensions;
    mockVscode.workspace.workspaceFolders = before.folders;
    mockVscode.workspace.getConfiguration = before.config;
    await fs.rm(root, { recursive: true, force: true });
  }
});
