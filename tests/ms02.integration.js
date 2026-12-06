// Opt-in real tools in disposable projects; never sends mail or uses external Spark servers.
const h = require("./helpers/managerHarness.cjs")();
const {
  assert,
  fs,
  path,
  os,
  Uri,
  loadModules,
  loadTemplates,
  resourceRoot,
  resolveModuleDependencies,
  createProjectFiles,
  updateGeneratedProject,
  parseManifest,
  mockVscode,
  provisionProject,
  token,
} = h;
const { getPlannedProjectTarget } = require("../out/projectFiles");
const { runProjectTool, runTarget, projectPath } = require("../out/tooling");
const distro = process.env.PPC_WSL;
if (distro)
  Uri.joinPath = (uri, ...parts) =>
    Uri.file(path.win32.join(uri.fsPath, ...parts));
const manager = process.env.PPC_MANAGER || "uv";
const spark = process.env.PPC_SPARK || "spark-connect";
const tools = {
  "windows.pdm": path.resolve(".runtime-tests/manager-tools/Scripts/pdm.exe"),
  "windows.hatch": path.resolve(
    ".runtime-tests/manager-tools/Scripts/hatch.exe",
  ),
  "windows.conda": path.resolve(".runtime-tests/miniforge/Scripts/conda.exe"),
};
if (distro)
  Object.assign(tools, {
    ["wsl." + distro + ".uv"]: "/var/tmp/ppc-validation/bin/uv",
    ["wsl." + distro + ".poetry"]: "poetry",
    ["wsl." + distro + ".pdm"]: "/var/tmp/ppc-validation/tools/bin/pdm",
    ["wsl." + distro + ".hatch"]: "/var/tmp/ppc-validation/tools/bin/hatch",
    ["wsl." + distro + ".conda"]: "/var/tmp/ppc-validation/miniforge/bin/conda",
  });
mockVscode.workspace.getConfiguration = () => ({
  get: (key, fallback) => (key === "toolPaths" ? tools : fallback),
});
mockVscode.extensions.all = ["ms-python.python", "charliermarsh.ruff"].map(
  (id) => ({ id }),
);
mockVscode.window.showInformationMessage = async () => "Not now";
mockVscode.window.showWarningMessage = async (message) => {
  if (message.startsWith("These requirements need PyPI"))
    return "Use PyPI packages";
  throw Error("Unexpected installation consent: " + message);
};
const lines = [];
const output = {
  append: (s) => lines.push(s),
  appendLine: (s) => lines.push(s),
};
const progress = { report: () => {} };
(async () => {
  const parent = distro
    ? path.win32.join(
        "\\\\wsl.localhost\\" + distro + "\\var\\tmp\\ppc-validation",
        "ms02-" + Date.now(),
      )
    : await fs.mkdtemp(path.join(os.tmpdir(), "ppc-ms02-real-"));
  await fs.mkdir(parent, { recursive: true });
  const [modules, templates] = await Promise.all([
    loadModules(resourceRoot),
    loadTemplates(resourceRoot),
  ]);
  const options = {
    parentUri: Uri.file(parent),
    projectName: "demo",
    packageName: "demo",
    pythonVersion: "3.11",
    projectManager: manager,
    pythonProvider: manager === "conda" ? "conda" : "uv",
    template: templates.find((t) => t.id === "minimal"),
    profile: "custom",
    modules: [],
    actions: {
      initializeGit: false,
      installPackages: false,
      openInVscode: false,
    },
  };
  const initial = await provisionProject(
    {
      target: getPlannedProjectTarget(options),
      options,
      pythonVersion: "3.11",
      lifecycleModuleIds: [],
      writeFiles: (version, quarto, resolved) =>
        createProjectFiles(resolved, version, quarto),
    },
    progress,
    output,
    token,
  );
  const base =
    initial.target.kind === "wsl"
      ? initial.target.uncPath
      : initial.target.projectPath;
  const manifest = parseManifest(
    await fs.readFile(path.join(base, ".python-project-creator.json"), "utf8"),
  );
  const ids = [
    "github-actions",
    "rest-api",
    "http-client",
    "smtp-email",
    "ruff",
    "pytest",
    "mypy",
    spark,
  ];
  const expanded = {
    ...options,
    pythonExecutable: manifest.pythonExecutable,
    modules: resolveModuleDependencies(ids, modules),
    actions: { ...options.actions, installPackages: true },
  };
  console.log(
    "Adding MS02 modules:",
    manager,
    distro || "Windows",
    spark,
    base,
  );
  const result = await provisionProject(
    {
      target: initial.target,
      options: expanded,
      pythonVersion: manifest.pythonResolved,
      lifecycleModuleIds: ids,
      writeFiles: async (version, quarto, resolved) => {
        await updateGeneratedProject(
          initial.target,
          manifest,
          resolved,
          ids,
          quarto,
          false,
        );
        return initial.target;
      },
    },
    progress,
    output,
    token,
  );
  await fs.writeFile(
    path.join(base, "tests/test_ms02_examples.py"),
    await fs.readFile(path.join(__dirname, "ms02_examples.py"), "utf8"),
  );
  const exe = await h.tooling.ensureTool(manager, result.target, output, token);
  for (const args of [
    ["pytest"],
    ["ruff", "check", "."],
    ["ruff", "format", "--check", "."],
    ["mypy", "src/demo"],
    ["python", "--version"],
  ]) {
    console.log("Check:", args.join(" "));
    await runProjectTool(manager, exe, result.target, args, output, token);
  }
  if (spark === "pyspark-local") {
    console.log("Running actual Spark local session");
    const settings = h.parseJsoncObject(
      await fs.readFile(path.join(base, ".vscode/settings.json"), "utf8"),
    );
    const env =
      settings[
        distro
          ? "terminal.integrated.env.linux"
          : "terminal.integrated.env.windows"
      ] || {};
    await runTarget(
      result.target,
      exe,
      ["run", "python", "-m", "demo.spark_local"],
      output,
      token,
      projectPath(result.target),
      env,
      180000,
    );
  }
  const report = {
    status: "passed",
    manager,
    target: distro || "Windows",
    spark,
    project: base,
    python: manifest.pythonResolved,
    checks: [
      "create minimal",
      "add MS02 modules",
      "health endpoint",
      "HTTP retry/4xx/5xx",
      "SMTP TLS mock (no mail sent)",
      "pytest",
      "ruff check/format",
      "mypy",
      spark === "pyspark-local"
        ? "real local Spark range.show"
        : "Connect client installed; missing endpoint rejected; no remote connection",
    ],
  };
  await fs.writeFile(
    path.resolve(
      ".runtime-tests/ms02-" +
        (distro ? "wsl-" : "") +
        manager +
        "-" +
        spark +
        "-result.json",
    ),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report));
})().catch((error) => {
  console.error(error);
  console.error(lines.join("\n"));
  process.exitCode = 1;
});
