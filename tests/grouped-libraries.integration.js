// Opt-in: real package installation and execution in disposable projects.
const h = require("./helpers/managerHarness.cjs")();
const {
  fs,
  path,
  Uri,
  loadTemplates,
  loadModules,
  resourceRoot,
  createProjectFiles,
} = h;
const { selectTemplateLibraries } = require("../out/templateSelection");
const { libraryModuleIds } = require("../out/libraryCatalog");
const { spawn, execFileSync } = require("node:child_process");
const distro = process.env.PPC_WSL;
const uv = distro ? "/var/tmp/ppc-validation/bin/uv" : "uv";
function capture(cmd, args) {
  return execFileSync(
    distro ? "wsl.exe" : cmd,
    distro ? ["-d", distro, "--", cmd, ...args] : args,
    { encoding: "utf8" },
  ).trim();
}
function run(args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      distro ? "wsl.exe" : uv,
      distro ? ["-d", distro, "--cd", cwd, "--", uv, ...args] : args,
      { cwd: distro ? undefined : cwd, stdio: "inherit" },
    );
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`uv exited ${code}`)),
    );
  });
}
(async () => {
  const evidence = path.resolve(__dirname, "../.runtime-tests");
  const linuxParent = "/var/tmp/ppc-validation/grouped-libraries";
  const parent = distro
    ? `\\\\wsl.localhost\\${distro}\\var\\tmp\\ppc-validation\\grouped-libraries`
    : evidence;
  await fs.mkdir(parent, { recursive: true });
  if (distro)
    Uri.joinPath = (uri, ...parts) =>
      Uri.file(path.win32.join(uri.fsPath, ...parts));
  const executable = capture(uv, ["python", "find", "3.12"]);
  const resolved = capture(executable, [
    "-c",
    "import platform;print(platform.python_version())",
  ]);
  const templates = await loadTemplates(resourceRoot),
    modules = await loadModules(resourceRoot);
  const template = selectTemplateLibraries(
    templates.find((t) => t.id === "minimal"),
    ["polars", "statsmodels", "sqlalchemy"],
  );
  const projectName = "grouped-libraries-" + Date.now();
  const target = await createProjectFiles(
    {
      parentUri: Uri.file(parent),
      projectName,
      packageName: "grouped_libraries",
      pythonVersion: "3.12",
      projectManager: "uv",
      pythonProvider: "uv",
      template,
      profile: "custom",
      modules: h.resolveModuleDependencies(
        template.defaultCapabilityIds,
        modules,
      ),
      actions: {
        initializeGit: false,
        installPackages: true,
        openInVscode: false,
      },
    },
    resolved,
  );
  const root = target.projectUri.fsPath;
  const cwd = distro ? linuxParent + "/" + projectName : root;
  await run(["sync", "--python", resolved], cwd);
  await fs.writeFile(
    path.join(root, "check.py"),
    `import polars as pl\nimport statsmodels.api as sm\nfrom sqlalchemy import create_engine, text\nfrom importlib.metadata import version\nassert pl.DataFrame({'value':[10,20,12]}).select(pl.col('value').sum()).item() == 42\nwith create_engine('sqlite://').connect() as connection:\n    assert connection.execute(text('SELECT 42')).scalar_one() == 42\nassert len(sm.add_constant([1,2,3])) == 3\nprint({name:version(name) for name in ['polars','statsmodels','sqlalchemy']})\nprint('Grouped libraries PASS: 42')\n`,
  );
  await run(["run", "--locked", "python", "check.py"], cwd);
  await run(["lock", "--check"], cwd);
  await fs.writeFile(
    path.join(
      evidence,
      distro
        ? "grouped-runtime-wsl-result.json"
        : "grouped-runtime-windows-result.json",
    ),
    JSON.stringify(
      {
        status: "passed",
        root,
        python: resolved,
        platform: distro ?? "Windows",
        checks: [
          "Minimal with cross-group packages",
          "real Polars aggregation 42",
          "SQLAlchemy SQLite query 42",
          "statsmodels import and transform",
          "lock check",
        ],
      },
      null,
      2,
    ),
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
