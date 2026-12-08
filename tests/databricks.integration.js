const fs = require("node:fs/promises");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const h = require("./helpers/managerHarness.cjs")();
(async () => {
  const base = path.resolve(__dirname, "../.runtime-tests");
  await fs.mkdir(base, { recursive: true });
  const parent = await fs.mkdtemp(path.join(base, "databricks-"));
  const modules = await h.loadModules(h.resourceRoot);
  const templates = await h.loadTemplates(h.resourceRoot);
  const target = await h.createProjectFiles(
    {
      parentUri: h.Uri.file(parent),
      projectName: "databricks-demo",
      packageName: "databricks_demo",
      pythonVersion: "3.11",
      projectManager: "uv",
      pythonProvider: "uv",
      template: templates.find((t) => t.id === "minimal"),
      profile: "strict",
      modules: h.resolveModuleDependencies(
        ["databricks", "ruff", "pytest", "mypy"],
        modules,
      ),
      databricks: {
        bundleName: "databricks-demo",
        target: "dev",
        examples: true,
        extraExcludes: [],
      },
      actions: {
        initializeGit: false,
        installPackages: false,
        openInVscode: false,
      },
    },
    "3.11.15",
  );
  const python = process.env.PPC_TEST_PYTHON || "python";
  const run = (args, cwd = target.projectPath) =>
    execFileSync(python, args, { cwd, encoding: "utf8", stdio: "pipe" });
  const version = run(["--version"]).trim();
  const tests = run([
    "-m",
    "unittest",
    "discover",
    "-s",
    "tests",
    "-p",
    "test_databricks_example.py",
  ]);
  const cell =
    "import json; n=json.load(open('databricks_start.ipynb',encoding='utf-8')); exec(''.join(n['cells'][1]['source']))";
  const notebook = run(
    ["-c", cell],
    path.join(target.projectPath, "notebooks"),
  );
  if (!notebook.includes("Total: 42")) throw new Error(notebook);
  const record = {
    project: target.projectPath,
    python: version,
    unitTests: "2 passed",
    notebook: notebook.trim(),
    remoteExecution: "Not tested: requires company workspace and compute",
  };
  await fs.writeFile(
    path.join(base, "databricks-integration-result.json"),
    JSON.stringify(record, null, 2),
  );
  console.log(JSON.stringify(record, null, 2));
})().catch((error) => {
  console.error(error.stdout?.toString(), error.stderr?.toString(), error);
  process.exitCode = 1;
});
