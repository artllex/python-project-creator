const { test, assert, fs, path, os, Uri, createVscodeMock, withVscode } =
  (() => {
    const {
      Uri,
      createVscodeMock,
      withVscode,
    } = require("./helpers/vscode.cjs");
    return {
      test: require("node:test"),
      assert: require("node:assert/strict"),
      fs: require("node:fs/promises"),
      path: require("node:path"),
      os: require("node:os"),
      Uri,
      createVscodeMock,
      withVscode,
    };
  })();
const mock = createVscodeMock();
const modules = withVscode(mock, () => ({
  provisioner: require("../out/projectProvisioner"),
  providers: require("../out/pythonProviders"),
  tooling: require("../out/tooling"),
  environments: require("../out/projectEnvironments"),
  structure: require("../out/projectStructure"),
  extensions: require("../out/vscodeExtensions"),
  interpreter: require("../out/projectInterpreter"),
}));
const output = { append() {}, appendLine() {} };
test("provisioning passes a resolved copy without mutating frozen wizard input", async () => {
  const input = Object.freeze({
    projectName: "demo",
    template: { runtimeDependencies: [] },
    pythonVersion: "3.11",
    projectManager: "uv",
    pythonProvider: "uv",
    modules: [],
    actions: {
      initializeGit: false,
      installPackages: false,
      openInVscode: false,
    },
  });
  const saved = [
    modules.providers.resolvePython,
    modules.tooling.ensureTool,
    modules.environments.createProjectEnvironment,
    modules.structure.updateProjectStructure,
    modules.extensions.offerRecommendedExtensionInstallation,
  ];
  try {
    modules.providers.resolvePython = async () => ({
      manager: "uv",
      requestedVersion: "3.11",
      resolvedVersion: "3.11.15",
      executable: "C:/Python/python.exe",
    });
    modules.tooling.ensureTool = async () => "uv";
    modules.environments.createProjectEnvironment = async () => {};
    modules.structure.updateProjectStructure = async () => {};
    modules.extensions.offerRecommendedExtensionInstallation = async () => {};
    const target = {
      kind: "windows",
      projectUri: Uri.file("C:/demo"),
      projectPath: "C:/demo",
    };
    await modules.provisioner.provisionProject(
      {
        target,
        options: input,
        pythonVersion: "3.11",
        lifecycleModuleIds: [],
        writeFiles: async (version, quarto, resolved) => {
          assert.notEqual(resolved, input);
          assert.equal(resolved.pythonExecutable, "C:/Python/python.exe");
          assert.equal(version, "3.11.15");
          return target;
        },
      },
      { report() {} },
      output,
      {
        isCancellationRequested: false,
        onCancellationRequested: () => ({ dispose() {} }),
      },
    );
    assert.equal(input.pythonExecutable, undefined);
  } finally {
    [
      modules.providers.resolvePython,
      modules.tooling.ensureTool,
      modules.environments.createProjectEnvironment,
      modules.structure.updateProjectStructure,
      modules.extensions.offerRecommendedExtensionInstallation,
    ] = saved;
  }
});

test("interpreter selection reports unavailable API instead of claiming success", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-python-api-"));
  try {
    await fs.mkdir(path.join(root, ".venv", "Scripts"), { recursive: true });
    await fs.writeFile(path.join(root, ".venv", "Scripts", "python.exe"), "");
    const manifest = {
      schemaVersion: 1,
      projectName: "demo",
      template: { runtimeDependencies: [] },
      packageName: "demo",
      templateId: "minimal",
      templateLabel: "Minimal",
      profile: "custom",
      modules: [],
      pythonRequested: "3.11",
      pythonResolved: "3.11.15",
    };
    await fs.writeFile(
      path.join(root, ".python-project-creator.json"),
      JSON.stringify(manifest),
    );
    mock.workspace.workspaceFolders = [{ uri: Uri.file(root) }];
    mock.extensions = { getExtension: () => ({ activate: async () => ({}) }) };
    const lines = [];
    await modules.interpreter.useProjectInterpreter({
      appendLine: (line) => lines.push(line),
    });
    assert.ok(
      lines.some((line) => line.includes("API is unavailable")),
      JSON.stringify(lines),
    );
    assert.ok(
      !lines.some((line) => line.includes("Selected project interpreter")),
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("structure generation uses one stat per entry without a duplicate existence probe", async () => {
  const seen = new Set();
  let duplicates = 0;
  const io = {
    stat: async (uri) => {
      const key = uri.toString();
      if (seen.has(key)) duplicates++;
      seen.add(key);
      return undefined;
    },
  };
  const body = await modules.structure.renderProjectStructure(
    Uri.file("/demo"),
    { template: { folders: [] }, modules: [] },
    io,
  );
  assert.match(body, /Project structure/);
  assert.ok(seen.size > 15);
  assert.equal(duplicates, 0);
});
