const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const { Uri, createVscodeMock, withVscode } = require("./helpers/vscode.cjs");
const mock = createVscodeMock();
const {
  ProjectFilePlan,
  updateGeneratedProject,
  createProjectFiles,
  loadModules,
  loadTemplates,
  parseManifest,
  runner,
} = withVscode(mock, () => ({
  ...require("../out/filePlan"),
  ...require("../out/projectUpdater"),
  ...require("../out/projectFiles"),
  ...require("../out/moduleRepository"),
  ...require("../out/templateRepository"),
  ...require("../out/projectAdoption"),
  runner: require("../out/processRunner"),
}));
const output = { append() {}, appendLine() {} };

test("file plan detects concurrent edits before any write and skips unchanged files", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-plan-"));
  const a = Uri.file(path.join(root, "a")),
    b = Uri.file(path.join(root, "b"));
  const original = mock.workspace.fs.writeFile;
  try {
    await fs.writeFile(a.fsPath, "original");
    await fs.writeFile(b.fsPath, "original");
    const plan = new ProjectFilePlan();
    await plan.writeText(a, "new");
    await plan.writeText(b, "new");
    await fs.writeFile(b.fsPath, "manual");
    await assert.rejects(plan.apply(), /changed during planning/);
    assert.equal(await fs.readFile(a.fsPath, "utf8"), "original");
    assert.equal(await fs.readFile(b.fsPath, "utf8"), "manual");
    const noOp = new ProjectFilePlan();
    await noOp.writeText(a, "original");
    mock.workspace.fs.writeFile = () => {
      throw new Error("Unchanged file was written");
    };
    await noOp.apply();
  } finally {
    mock.workspace.fs.writeFile = original;
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("file plan restores completed writes after a later filesystem failure", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-rollback-"));
  const a = Uri.file(path.join(root, "a")),
    b = Uri.file(path.join(root, "b"));
  const original = mock.workspace.fs.writeFile;
  try {
    await fs.writeFile(a.fsPath, "original");
    const plan = new ProjectFilePlan();
    await plan.writeText(a, "new");
    await plan.writeText(b, "new");
    mock.workspace.fs.writeFile = async (u, content) => {
      if (u.fsPath === b.fsPath) throw new Error("Disk failure");
      return original(u, content);
    };
    await assert.rejects(plan.apply(), /Disk failure/);
    assert.equal(await fs.readFile(a.fsPath, "utf8"), "original");
    await assert.rejects(fs.stat(b.fsPath), { code: "ENOENT" });
  } finally {
    mock.workspace.fs.writeFile = original;
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("late README state errors and malformed YAML leave all existing project files unchanged", async () => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-update-"));
  try {
    const resource = Uri.file(path.resolve(__dirname, ".."));
    const modules = await loadModules(resource),
      templates = await loadTemplates(resource);
    const options = {
      parentUri: Uri.file(parent),
      projectName: "demo",
      packageName: "demo",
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
    const target = await createProjectFiles(options, "3.11.15");
    const read = (name) =>
      fs.readFile(path.join(target.projectPath, name), "utf8");
    const manifest = parseManifest(await read(".python-project-creator.json"));
    const before = await read("pyproject.toml");
    const state = path.join(
      target.projectPath,
      ".vscode/.python-project-creator-readme.json",
    );
    const originalState = await fs.readFile(state, "utf8");
    await fs.writeFile(state, "{invalid");
    const expanded = {
      ...options,
      modules: modules.filter((m) => m.id === "ruff"),
    };
    await assert.rejects(
      updateGeneratedProject(
        target,
        manifest,
        expanded,
        ["ruff"],
        undefined,
        false,
      ),
      /JSON|position|property/i,
    );
    assert.equal(await read("pyproject.toml"), before);
    assert.deepEqual(
      parseManifest(await read(".python-project-creator.json")),
      manifest,
    );
    await fs.writeFile(state, originalState);
    await fs.writeFile(
      path.join(target.projectPath, "_quarto.yml"),
      "format: [broken",
    );
    await assert.rejects(
      updateGeneratedProject(
        target,
        manifest,
        expanded,
        ["ruff"],
        undefined,
        false,
      ),
      /Invalid YAML/,
    );
    assert.equal(await read("pyproject.toml"), before);
  } finally {
    await fs.rm(parent, { recursive: true, force: true });
  }
});

test("process failures distinguish missing tools, exit codes, timeouts and complete output limits", async () => {
  await assert.rejects(
    runner.runProcess("ppc-command-that-does-not-exist", [], { output }),
    (e) => runner.isUnavailableTool(e),
  );
  await assert.rejects(
    runner.runProcess(process.execPath, ["-e", "process.exit(3)"], { output }),
    (e) =>
      e instanceof runner.ProcessExecutionError &&
      e.result.exitCode === 3 &&
      !runner.isUnavailableTool(e),
  );
  await assert.rejects(
    runner.runProcess(process.execPath, ["-e", "setInterval(()=>{},1000)"], {
      output,
      timeoutMs: 100,
    }),
    (e) => e instanceof runner.ProcessTimeoutError,
  );
  await assert.rejects(
    runner.runProcess(
      process.execPath,
      ["-e", 'console.log("x".repeat(5000))'],
      { output, maxOutputBytes: 100 },
    ),
    (e) => e instanceof runner.ProcessOutputLimitError,
  );
});

test("process cancellation stops a spawned descendant", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-cancel-"));
  const pidFile = path.join(root, "pid");
  let cancel;
  const token = {
    isCancellationRequested: false,
    onCancellationRequested: (f) => {
      cancel = f;
      return { dispose() {} };
    },
  };
  const script = `const {spawn}=require('node:child_process');const fs=require('node:fs');const child=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'});fs.writeFileSync(process.argv[1],String(child.pid));setInterval(()=>{},1000);`;
  const running = runner.runProcess(process.execPath, ["-e", script, pidFile], {
    output,
    token,
  });
  const rejected = assert.rejects(
    running,
    (e) => e instanceof runner.ProcessCancelledError,
  );
  try {
    for (let n = 0; n < 100; n++) {
      try {
        await fs.stat(pidFile);
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 20));
      }
    }
    const pid = Number(await fs.readFile(pidFile, "utf8"));
    token.isCancellationRequested = true;
    cancel();
    await rejected;
    assert.throws(
      () => process.kill(pid, 0),
      (e) => e.code === "ESRCH",
    );
  } finally {
    token.isCancellationRequested = true;
    cancel?.();
    await fs.rm(root, { recursive: true, force: true });
  }
});
