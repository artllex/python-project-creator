const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const Module = require("node:module");
const {
  dependencyName,
  readTomlStringArray,
  readTomlStringFromSection,
  mergeTomlStringArrayInSection,
  hasTomlSection,
  insertBeforeBuildSystem,
} = require("../out/tomlDocument.js");
const {
  parseJsoncObject,
  mergeJsoncDefaults,
  mergeJsoncRecommendations,
} = require("../out/jsoncDocument.js");

const { Uri, createVscodeMock } = require("./helpers/vscode.cjs");
const mockVscode = createVscodeMock();
mockVscode.extensions = {
  all: [
    "ms-python.python",
    "charliermarsh.ruff",
    "ms-toolsai.jupyter",
    "quarto.quarto",
  ].map((id) => ({ id })),
};
const originalLoad = Module._load;
Module._load = function (request, ...args) {
  return request === "vscode"
    ? mockVscode
    : originalLoad.call(this, request, ...args);
};
const {
  createProjectTarget,
  toVscodeWorkspaceUri,
} = require("../out/platform.js");
const {
  parseManifest,
  assertCompatiblePyproject,
} = require("../out/projectAdoption.js");
const { detectExistingModules } = require("../out/moduleDetection.js");
const { createProjectFiles } = require("../out/projectFiles.js");
const { updateGeneratedProject } = require("../out/projectUpdater.js");
const { provisionProject } = require("../out/projectProvisioner.js");
const { runProcess } = require("../out/processRunner.js");
const { readOrAdoptManifest } = require("../out/projectAdoption.js");
const { createProjectCommand } = require("../out/createProjectCommand.js");
const { addModuleCommand } = require("../out/addModuleCommand.js");
const { loadModules } = require("../out/moduleRepository.js");
const { loadTemplates } = require("../out/templateRepository.js");
const { resolveModuleDependencies } = require("../out/moduleGraph.js");
const {
  updateProjectStructure,
  mergeStructureReadme,
} = require("../out/projectStructure.js");
Module._load = originalLoad;
const resourceRoot = Uri.file(path.resolve(__dirname, ".."));
// Opt-in: invokes real CLIs; installs declared Python/packages in disposable projects.
// Tool CLIs must already be present. No automatic tool-install prompt is accepted.
const distro = process.env.PPC_WSL;
if (distro)
  Uri.joinPath = (uri, ...parts) =>
    Uri.file(path.win32.join(uri.fsPath, ...parts));
mockVscode.extensions = {
  all: [
    "ms-python.python",
    "charliermarsh.ruff",
    "ms-toolsai.jupyter",
    "quarto.quarto",
  ].map((id) => ({ id })),
};
const withDefaultCapabilities = process.env.PPC_TEMPLATE_DEFAULTS === "1";
const domainTemplate = process.env.PPC_TEMPLATE || "minimal";
const matrixPrefix = process.env.PPC_TEMPLATE
  ? "template-" +
    (withDefaultCapabilities ? "defaults-" : "") +
    domainTemplate +
    "-"
  : "matrix-";
const matrixManager = process.argv[2] || "uv";
const matrixProvider = process.argv[3] || matrixManager;
const filesOnlyCheck = process.env.PPC_FILES_ONLY_CHECK === "1";
const toolRoot = path.resolve(
  __dirname,
  "..",
  ".runtime-tests",
  "manager-tools",
  "Scripts",
);
const tools = {
  "windows.pdm": path.join(toolRoot, "pdm.exe"),
  "windows.hatch": path.join(toolRoot, "hatch.exe"),
  "windows.conda": path.resolve(
    __dirname,
    "..",
    ".runtime-tests",
    "miniforge",
    "Scripts",
    "conda.exe",
  ),
};
if (distro)
  Object.assign(tools, {
    ["wsl." + distro + ".uv"]: "/var/tmp/ppc-validation/bin/uv",
    ["wsl." + distro + ".poetry"]: "poetry",
    ["wsl." + distro + ".pdm"]: "/var/tmp/ppc-validation/tools/bin/pdm",
    ["wsl." + distro + ".hatch"]: "/var/tmp/ppc-validation/tools/bin/hatch",
    ["wsl." + distro + ".conda"]: "/var/tmp/ppc-validation/miniforge/bin/conda",
  });
Object.assign(tools, JSON.parse(process.env.PPC_TOOL_PATHS || "{}"));
mockVscode.workspace.getConfiguration = () => ({
  get: (key, fallback) => (key === "toolPaths" ? tools : fallback),
});
mockVscode.window.showInformationMessage = async () => "Not now";
mockVscode.window.showWarningMessage = async (message) => {
  if (message.startsWith("Quarto reporting was selected"))
    return "Create files only";
  if (message.startsWith("These requirements need PyPI"))
    return "Use PyPI packages";
  throw Error("Unexpected installation prompt: " + message);
};
const { runProjectTool, environmentPython } = require("../out/tooling.js");
const token = {
  isCancellationRequested: false,
  onCancellationRequested: () => ({ dispose() {} }),
};
const progress = { report: () => {} };
const lines = [];
const output = {
  appendLine: (x) => lines.push(x),
  append: (x) => lines.push(x),
};
(async () => {
  const testRoot = path.resolve(__dirname, "..", ".runtime-tests");
  await fs.mkdir(testRoot, { recursive: true });
  if (!filesOnlyCheck)
    await fs.rm(
      path.join(
        testRoot,
        matrixPrefix +
          (distro ? "wsl-" : "") +
          matrixManager +
          "-" +
          matrixProvider +
          "-result.json",
      ),
      { force: true },
    );
  const parent = distro
    ? path.win32.join(
        "\\\\wsl.localhost\\" + distro + "\\var\\tmp\\ppc-validation",
        matrixPrefix + matrixManager + "-" + matrixProvider + "-" + Date.now(),
      )
    : await fs.mkdtemp(path.join(os.tmpdir(), "ppc-template-"));
  await fs.mkdir(parent, { recursive: true });
  const [modules, templates] = await Promise.all([
    loadModules(resourceRoot),
    loadTemplates(resourceRoot),
  ]);
  const options = {
    parentUri: Uri.file(parent),
    projectName: "matrix-demo",
    packageName: "matrix_demo",
    pythonVersion: "3.11",
    projectManager: matrixManager,
    pythonProvider: matrixProvider,
    template: templates.find((t) => t.id === domainTemplate),
    profile: "custom",
    modules: filesOnlyCheck
      ? resolveModuleDependencies(["ruff"], modules)
      : withDefaultCapabilities
        ? resolveModuleDependencies(
            templates.find((t) => t.id === domainTemplate).defaultModules,
            modules,
          )
        : [],
    actions: {
      initializeGit: false,
      installPackages: false,
      openInVscode: false,
    },
  };
  if (matrixProvider === "existing" && distro) {
    const { execFileSync } = require("node:child_process");
    options.pythonExecutable = execFileSync(
      "wsl.exe",
      [
        "-d",
        distro,
        "--",
        "/var/tmp/ppc-validation/bin/uv",
        "python",
        "find",
        "--managed-python",
        "3.11",
      ],
      { encoding: "utf8" },
    ).trim();
  }
  if (matrixProvider === "existing" && !distro) {
    const { execFileSync } = require("node:child_process");
    options.pythonExecutable = execFileSync(
      "uv",
      ["python", "find", "--managed-python", "3.11"],
      { encoding: "utf8" },
    ).trim();
  }
  const { getPlannedProjectTarget } = require("../out/projectFiles.js");
  console.log(
    matrixManager +
      "/" +
      matrixProvider +
      ": create files and environment without installing project packages",
  );
  const initial = await provisionProject(
    {
      target: getPlannedProjectTarget(options),
      options,
      pythonVersion: options.pythonVersion,
      lifecycleModuleIds: options.modules.map((m) => m.id),
      writeFiles: (version, quarto, resolvedOptions) =>
        createProjectFiles(resolvedOptions, version, quarto),
    },
    progress,
    output,
    token,
  );
  const base =
    initial.target.kind === "wsl"
      ? initial.target.uncPath
      : initial.target.projectPath;
  const read = (name) => fs.readFile(path.join(base, name), "utf8");
  const manifest = parseManifest(await read(".python-project-creator.json"));
  assert.equal(manifest.pythonProvider, matrixProvider);
  assert.equal(manifest.projectManager, matrixManager);
  const beforePin = await read(".python-version");
  assert.ok(beforePin.startsWith("3.11."));
  if (filesOnlyCheck) {
    const { runTarget } = require("../out/tooling");
    await runTarget(
      initial.target,
      environmentPython(initial.target, matrixManager),
      [
        "-s",
        "-c",
        "import importlib.util; assert importlib.util.find_spec('ruff') is None",
      ],
      output,
      token,
    );
    if (matrixManager === "conda")
      await assert.rejects(
        fs.stat(
          path.join(
            base,
            distro ? ".conda/bin/ruff" : ".conda/Library/bin/ruff.exe",
          ),
        ),
        { code: "ENOENT" },
      );
    const lock = {
      uv: "uv.lock",
      poetry: "poetry.lock",
      pdm: "pdm.lock",
      hatch: "pylock.toml",
      conda: "environment.yml",
    }[matrixManager];
    if (matrixManager === "hatch")
      await assert.rejects(fs.stat(path.join(base, lock)), { code: "ENOENT" });
    else assert.ok(await read(lock));
    await fs.writeFile(
      path.join(
        testRoot,
        "files-only-" + (distro ? "wsl-" : "") + matrixManager + "-result.json",
      ),
      JSON.stringify(
        {
          status: "passed",
          manager: matrixManager,
          platform: distro || "Windows",
          checks: [
            "Ruff declared but not installed",
            "environment interpreter exists",
            "lock/spec behavior matches documentation",
          ],
        },
        null,
        2,
      ),
    );
    console.log(matrixManager + ": files-only PASS");
    return;
  }

  await fs.writeFile(
    path.join(base, ".vscode/settings.json"),
    '{ // manual matrix setting\n"editor.fontSize":19,\n}\n',
  );
  const expanded = {
    ...options,
    modules: resolveModuleDependencies(
      [
        ...options.modules.map((m) => m.id),
        "ruff",
        "pytest",
        "pre-commit",
        "mypy",
      ],
      modules,
    ),
    profile: "strict",
    actions: {
      initializeGit: true,
      installPackages: true,
      openInVscode: false,
    },
  };
  const ids = expanded.modules
    .map((module) => module.id)
    .filter((id) => !manifest.modules.includes(id));
  if (process.env.PPC_TEST_EXTRAS === "1") {
    const file = path.join(base, "pyproject.toml");
    const { mergeTomlStringArrayInSection } = require("../out/tomlDocument");
    await fs.writeFile(
      file,
      mergeTomlStringArrayInSection(
        await read("pyproject.toml"),
        "project",
        "dependencies",
        ["httpx[http2]>=0.27,<1"],
      ),
    );
  }
  await fs.appendFile(
    path.join(base, "pyproject.toml"),
    '\n[tool.matrix]\nmanual = "keep" # custom TOML\n',
  );
  const managerGuideFile = path.join(
    base,
    "docs/guides/environment/" + matrixManager + ".md",
  );
  await fs.appendFile(managerGuideFile, "\nUser guide note: preserve this.\n");
  if (matrixManager === "conda")
    await fs.appendFile(
      path.join(base, "environment.yml"),
      "\n# custom YAML comment\n",
    );
  console.log(
    matrixManager + "/" + matrixProvider + ": add Strict modules and install",
  );
  await provisionProject(
    {
      target: initial.target,
      options: expanded,
      pythonVersion: manifest.pythonResolved,
      lifecycleModuleIds: ids,
      gitRepositoryExists: false,
      writeFiles: async (version, quarto, resolvedOptions) => {
        assert.equal(version, manifest.pythonResolved);
        await updateGeneratedProject(
          initial.target,
          manifest,
          resolvedOptions,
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
  assert.equal(await read(".python-version"), beforePin);
  assert.match(await read("pyproject.toml"), /custom TOML/);
  assert.match(await fs.readFile(managerGuideFile, "utf8"), /User guide note/);
  if (matrixManager === "conda")
    assert.match(await read("environment.yml"), /custom YAML comment/);
  assert.match(await read(".vscode/settings.json"), /manual matrix setting/);
  const snapshots = await Promise.all(
    ["pyproject.toml", ".vscode/settings.json"].map(read),
  );
  await updateGeneratedProject(
    initial.target,
    manifest,
    expanded,
    ids,
    undefined,
    true,
  );
  assert.deepEqual(
    await Promise.all(["pyproject.toml", ".vscode/settings.json"].map(read)),
    snapshots,
  );
  const updatedManifest = parseManifest(
    await read(".python-project-creator.json"),
  );
  assert.equal(updatedManifest.pythonProvider, matrixProvider);
  assert.equal(updatedManifest.projectManager, matrixManager);
  assert.ok(await read(".git/hooks/pre-commit"));
  const tool = distro
    ? tools["wsl." + distro + "." + matrixManager]
    : tools["windows." + matrixManager] || matrixManager;
  for (const args of [
    ["pytest"],
    ["ruff", "check", "."],
    ["ruff", "format", "--check", "."],
    ["mypy", "src/matrix_demo"],
    ["python", "-c", "import matrix_demo; print(matrix_demo.__name__)"],
  ])
    await runProjectTool(
      matrixManager,
      tool,
      initial.target,
      args,
      output,
      token,
    );
  if (matrixManager === "uv")
    await assert.rejects(fs.stat(path.join(base, "poetry.lock")), {
      code: "ENOENT",
    });
  const guideName = {
    uv: "uv",
    poetry: "poetry",
    pdm: "pdm",
    hatch: "hatch",
    conda: "conda",
  }[matrixManager];
  assert.ok(
    await read(
      "docs/guides/" +
        require("../out/guideContent").guidePaths[guideName + ".md"],
    ),
  );
  const { runTarget, projectPath } = require("../out/tooling");
  await runTarget(
    initial.target,
    "git",
    ["add", "."],
    output,
    token,
    projectPath(initial.target),
  );
  await runProjectTool(
    matrixManager,
    tool,
    initial.target,
    ["pre-commit", "run", "--all-files"],
    output,
    token,
  );
  if (withDefaultCapabilities)
    await runProjectTool(
      matrixManager,
      tool,
      initial.target,
      ["python", "-c", "import jupyterlab,ipykernel,sqlalchemy"],
      output,
      token,
    );
  if (process.env.PPC_TEMPLATE) {
    const imports = {
      "data-science":
        "pandas,numpy,scipy,pyarrow,openpyxl,matplotlib,seaborn,plotly,statsmodels",
      "machine-learning":
        "sklearn,xgboost,lightgbm,catboost,optuna,shap,pycaret",
      "bayesian-marketing": "pymc,pymc_marketing,arviz",
      package: "build,twine",
    }[domainTemplate];
    if (imports)
      await runProjectTool(
        matrixManager,
        tool,
        initial.target,
        ["python", "-c", "import " + imports],
        output,
        token,
      );
    assert.ok(await read("docs/guides/templates/" + domainTemplate + ".md"));
  }
  await fs.writeFile(
    path.join(
      testRoot,
      matrixPrefix +
        (distro ? "wsl-" : "") +
        matrixManager +
        "-" +
        matrixProvider +
        "-result.json",
    ),
    JSON.stringify(
      {
        status: "passed",
        base,
        manager: matrixManager,
        pythonProvider: matrixProvider,
        python: manifest.pythonResolved,
        platform: distro || "Windows",
        checks: [
          "create files-only",
          "environment exists",
          "add modules",
          "package install",
          "Git hook",
          "pytest",
          "Ruff lint and format",
          "pin retained",
          "manual settings and TOML retained",
          "manual guide retained",
          "idempotent update",
          "mypy",
          "project import",
          "guides present",
        ],
      },
      null,
      2,
    ),
  );
  console.log(
    matrixManager +
      "/" +
      matrixProvider +
      ": PASS, Python " +
      manifest.pythonResolved,
  );
})()
  .catch((error) => {
    console.error(error);
    console.error(lines.join("\n").slice(-14000));
    process.exitCode = 1;
  })
  .finally(async () => {
    await fs.writeFile(
      path.resolve(
        __dirname,
        "..",
        ".runtime-tests",
        matrixPrefix +
          (distro ? "wsl-" : "") +
          matrixManager +
          "-" +
          matrixProvider +
          ".log",
      ),
      lines.join("\n"),
    );
  });
