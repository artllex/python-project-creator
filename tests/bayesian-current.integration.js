// Actual current Bayesian template; invoked explicitly because this installs the heavy runtime.
const h = require("./helpers/managerHarness.cjs")();
const { fs, path, Uri, loadTemplates, resourceRoot, createProjectFiles } = h;
const { spawn, execFileSync } = require("node:child_process");
function run(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}`)),
    );
  });
}
const distro = process.env.PPC_WSL;
const uv = distro ? "/var/tmp/ppc-validation/bin/uv" : "uv";
function tool(args, cwd) {
  return distro
    ? run("wsl.exe", ["-d", distro, "--cd", cwd, "--", uv, ...args])
    : run(uv, args, cwd);
}
function capture(cmd, args) {
  return execFileSync(
    distro ? "wsl.exe" : cmd,
    distro ? ["-d", distro, "--", cmd, ...args] : args,
    { encoding: "utf8" },
  ).trim();
}
(async () => {
  const evidence = path.resolve(__dirname, "../.runtime-tests");
  const linuxParent = "/var/tmp/ppc-validation/bayesian-current";
  const parent = distro
    ? `\\\\wsl.localhost\\${distro}\\var\\tmp\\ppc-validation\\bayesian-current`
    : evidence;
  await fs.mkdir(parent, { recursive: true });
  if (distro)
    Uri.joinPath = (uri, ...parts) =>
      Uri.file(path.win32.join(uri.fsPath, ...parts));
  const template = (await loadTemplates(resourceRoot)).find(
    (t) => t.id === "bayesian-marketing",
  );
  await tool(["python", "install", "3.12"], distro ? linuxParent : parent);
  const executable = capture(uv, ["python", "find", "3.12"]);
  const resolved = capture(executable, [
    "-c",
    "import platform;print(platform.python_version())",
  ]);
  const projectName = "bayesian-current-" + Date.now();
  const target = await createProjectFiles(
    {
      parentUri: Uri.file(parent),
      projectName,
      packageName: "bayesian_current",
      pythonVersion: "3.12",
      projectManager: "uv",
      pythonProvider: "uv",
      template,
      profile: "custom",
      modules: [],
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
  await tool(["sync", "--python", resolved], cwd);
  const check = `import sys, importlib.metadata as m\nimport pymc as pm\nimport arviz as az\nimport pymc_marketing\nassert sys.version_info[:2] == (3,12)\nwith pm.Model():\n    mean=pm.Normal('mean',mu=0,sigma=1)\n    pm.Normal('observed',mu=mean,sigma=1,observed=[0.1,0.3,-0.2])\n    trace=pm.sample(draws=200,tune=200,chains=2,cores=1,random_seed=42,progressbar=False)\nsummary=az.summary(trace)\nassert 'mean' in summary.index\nprint(summary)\nprint({name:m.version(name) for name in ['pymc-marketing','pymc','arviz','numpy','pandas']})\nprint('Bayesian Python 3.12 PASS')\n`;
  await fs.writeFile(path.join(root, "check.py"), check);
  await tool(["run", "--locked", "python", "check.py"], cwd);
  await tool(["lock", "--check"], cwd);
  await fs.writeFile(
    path.join(
      evidence,
      distro
        ? "bayesian-current-wsl-result.json"
        : "bayesian-current-result.json",
    ),
    JSON.stringify(
      {
        status: "passed",
        root,
        python: resolved,
        platform: distro ?? "Windows",
        checks: [
          "current full template",
          "uv sync",
          "pymc_marketing import",
          "actual guide sampling",
          "ArviZ summary",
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
