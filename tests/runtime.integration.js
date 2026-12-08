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
} = require("../out/tomlDocument.js");
const {
  parseJsoncObject,
  mergeJsoncDefaults,
  mergeJsoncRecommendations,
} = require("../out/jsoncDocument.js");

const { Uri, createVscodeMock } = require("./helpers/vscode.cjs");
const mockVscode = createVscodeMock();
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
const { loadModules } = require("../out/moduleRepository.js");
const { loadTemplates } = require("../out/templateRepository.js");
const { resolveModuleDependencies } = require("../out/moduleGraph.js");
Module._load = originalLoad;
const resourceRoot = Uri.file(path.resolve(__dirname, ".."));
// Opt-in integration: real uv/Poetry/Git processes, with only VS Code's UI/fs
// supplied by a test adapter. This is not an extension-host/UI E2E test.
mockVscode.extensions = {
  all: ["ms-python.python", "charliermarsh.ruff"].map((id) => ({ id })),
};
mockVscode.window.showInformationMessage = async () => "Not now";
mockVscode.window.showWarningMessage = async (message) => {
  throw new Error(`INSTALLATION_NOT_APPROVED: ${message}`);
};
const { spawnSync } = require("node:child_process");
const token = {
  isCancellationRequested: false,
  onCancellationRequested: () => ({ dispose() {} }),
};
const logs = [];
const output = {
  appendLine: (line) => {
    logs.push(line);
    console.log(line);
  },
  append: (line) => {
    logs.push(line);
    process.stdout.write(line);
  },
};
const progress = { report: () => {} };
(async () => {
  const root = path.resolve(
    process.env.PPC_TEST_ROOT || path.join(__dirname, "..", ".runtime-tests"),
  );
  await fs.mkdir(root, { recursive: true });
  const parent = await fs.mkdtemp(path.join(root, "windows-"));
  const [modules, templates] = await Promise.all([
    loadModules(resourceRoot),
    loadTemplates(resourceRoot),
  ]);
  const options = {
    ...(process.env.PPC_EDITOR_TEST
      ? {
          editor: {
            formatOnSave: "fix",
            documents: true,
            web: false,
            tasks: true,
            debug: true,
            typeChecking: true,
            extensions: "recommend",
          },
        }
      : {}),
    parentUri: Uri.file(parent),
    projectManager: process.env.PPC_PROJECT_MANAGER === "uv" ? "uv" : "poetry",
    projectName: "runtime-demo",
    packageName: "runtime_demo",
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
  const { getPlannedProjectTarget } = require("../out/projectFiles.js");
  const initial = await provisionProject(
    {
      target: getPlannedProjectTarget(options),
      options,
      pythonVersion: "3.11",
      lifecycleModuleIds: [],
      writeFiles: (version, quarto, resolvedOptions) =>
        createProjectFiles(resolvedOptions, version, quarto),
    },
    progress,
    output,
    token,
  );
  const base = initial.target.projectPath;
  const read = (name) => fs.readFile(path.join(base, name), "utf8");
  const pin = await read(".python-version");
  assert.match(pin, /^3\.11\.\d+\s*$/);
  assert.ok(
    await read(options.projectManager === "uv" ? "uv.lock" : "poetry.lock"),
  );
  const manifest = parseManifest(await read(".python-project-creator.json"));
  await fs.writeFile(
    path.join(base, ".vscode/settings.json"),
    '{ // manual runtime setting\n"editor.fontSize":19,\n"python.defaultInterpreterPath":"manual",\n}\n',
  );
  const expanded = {
    ...options,
    profile: "standard",
    modules: resolveModuleDependencies(
      ["ruff", "pytest", "pre-commit"],
      modules,
    ),
    actions: {
      initializeGit: true,
      installPackages: true,
      openInVscode: false,
    },
  };
  const ids = expanded.modules.map((m) => m.id);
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
  assert.equal(await read(".python-version"), pin);
  assert.equal(
    parseManifest(await read(".python-project-creator.json")).pythonResolved,
    manifest.pythonResolved,
  );
  assert.equal(
    parseJsoncObject(await read(".vscode/settings.json"))["editor.fontSize"],
    19,
  );
  assert.equal(
    parseJsoncObject(await read(".vscode/settings.json"))[
      "python.defaultInterpreterPath"
    ],
    "manual",
  );
  assert.ok(await read(".git/hooks/pre-commit"));
  const run = (args) => {
    const result = spawnSync(options.projectManager, args, {
      cwd: base,
      encoding: "utf8",
    });
    console.log(result.stdout, result.stderr);
    assert.equal(result.status, 0);
  };
  if (process.env.PPC_EDITOR_TEST) {
    const tasks = parseJsoncObject(await read(".vscode/tasks.json")).tasks;
    for (const task of tasks.filter(
      (task) =>
        task.type === "process" &&
        ["PPC: Tests", "PPC: Ruff lint", "PPC: Check formatting"].includes(
          task.label,
        ),
    )) {
      const command = task.command.replaceAll("${workspaceFolder}", base);
      const result = spawnSync(command, task.args, {
        cwd: base,
        encoding: "utf8",
      });
      assert.equal(
        result.status,
        0,
        `${task.label}: ${result.stderr} ${result.stdout}`,
      );
      console.log(`Generated task PASS: ${task.label}`);
    }
  }
  run(["run", "pytest"]);
  run(["run", "ruff", "check", "."]);
  run(["run", "ruff", "format", "--check", "."]);
  await fs.writeFile(
    path.join(root, options.projectManager + "-windows-result.json"),
    JSON.stringify(
      {
        status: "passed",
        kind: "real-process integration with VS Code adapter",
        base,
        python: pin.trim(),
        checks: [
          "uv minor latest patch",
          "Poetry local venv",
          "lock without install",
          "add standard modules and install",
          "Git init and hook",
          "Python pin unchanged",
          "manual settings preserved",
          "pytest",
          "ruff check",
          "ruff format check",
        ],
      },
      null,
      2,
    ),
  );
  const target = createProjectTarget(
    Uri.from({
      scheme: "vscode-remote",
      authority: "wsl+Ubuntu-22.04",
      path: "/tmp/ppc-not-created",
    }),
  );
  const wslAvailable =
    spawnSync("wsl.exe", ["-d", "Ubuntu-22.04", "--", "true"], {
      encoding: "utf8",
    }).status === 0;
  const uvAvailable =
    wslAvailable &&
    spawnSync(
      "wsl.exe",
      [
        "-d",
        "Ubuntu-22.04",
        "--",
        "bash",
        "-lc",
        'test -x "$HOME/.local/bin/uv" || command -v uv',
      ],
      { encoding: "utf8" },
    ).status === 0;
  if (!wslAvailable || uvAvailable) {
    await fs.writeFile(
      path.join(root, "wsl-result.json"),
      JSON.stringify(
        {
          status: "missing-uv cancellation case skipped",
          reason: wslAvailable
            ? "uv is now installed"
            : "Ubuntu-22.04 is unavailable",
        },
        null,
        2,
      ),
    );
    await fs.writeFile(path.join(root, "runtime.log"), logs.join("\n"));
    return;
  }
  let wrote = false;
  await assert.rejects(
    provisionProject(
      {
        target,
        options: {
          ...options,
          actions: {
            initializeGit: false,
            installPackages: false,
            openInVscode: false,
          },
        },
        pythonVersion: "3.11",
        lifecycleModuleIds: [],
        writeFiles: async () => {
          wrote = true;
          throw Error("must not write");
        },
      },
      progress,
      output,
      token,
    ),
    /INSTALLATION_NOT_APPROVED.*uv/s,
  );
  assert.equal(wrote, false);
  await fs.writeFile(
    path.join(root, "wsl-result.json"),
    JSON.stringify(
      {
        status: "blocked for full integration; missing-uv cancellation passed",
        distro: "Ubuntu-22.04",
        noFilesWritten: !wrote,
      },
      null,
      2,
    ),
  );
  await fs.writeFile(path.join(root, "runtime.log"), logs.join("\n"));
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
