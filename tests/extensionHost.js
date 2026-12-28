// Run with VS Code --extensionDevelopmentPath and --extensionTestsPath.
// Uses the real VS Code extension host and workspace.fs; no API substitutes.
const vscode = require("vscode");
const fs = require("node:fs/promises");
const path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname, "..");
let runtimeRoot = root;
exports.run = async function () {
  const resultPath = path.join(
    root,
    ".runtime-tests",
    "extension-host-result.json",
  );
  try {
    const extension = vscode.extensions.getExtension(
      "arkadiusz-pajda.python-project-creator",
    );
    assert.ok(extension, "Development extension is available");
    runtimeRoot = extension.extensionPath;
    await extension.activate();
    const commands = await vscode.commands.getCommands(true);
    assert.ok(commands.includes("pythonProjectCreator.newProject"));
    assert.ok(commands.includes("pythonProjectCreator.addModule"));
    assert.ok(commands.includes("pythonProjectCreator.refreshGuides"));
    assert.ok(commands.includes("pythonProjectCreator.configureDatabricks"));
    assert.ok(
      commands.includes("pythonProjectCreator.configureToolInstallation"),
    );
    const { chooseExecutable } = require(
      path.join(runtimeRoot, "out/executablePicker"),
    );
    const accept = "workbench.action.acceptSelectedQuickOpenItem";
    const cancel = "workbench.action.closeQuickOpen";
    assert.ok(commands.includes(accept));
    assert.ok(commands.includes(cancel));
    const accepted = chooseExecutable(
      { kind: "wsl", distroName: "Ubuntu-22.04" },
      "PPC picker acceptance test",
      ["/usr/bin/python3"],
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    await vscode.commands.executeCommand(accept);
    assert.equal(await accepted, "/usr/bin/python3");
    const cancelled = chooseExecutable(
      { kind: "windows" },
      "PPC picker cancellation test",
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    await vscode.commands.executeCommand(cancel);
    assert.equal(await cancelled, undefined);
    const { loadModules } = require(
      path.join(runtimeRoot, "out/moduleRepository"),
    );
    const { loadTemplates } = require(
      path.join(runtimeRoot, "out/templateRepository"),
    );
    const { createProjectFiles } = require(
      path.join(runtimeRoot, "out/projectFiles"),
    );
    const { updateGeneratedProject } = require(
      path.join(runtimeRoot, "out/projectUpdater"),
    );
    const { parseManifest } = require(
      path.join(runtimeRoot, "out/projectAdoption"),
    );
    const { resolveModuleDependencies } = require(
      path.join(runtimeRoot, "out/moduleGraph"),
    );
    const { parseJsoncObject } = require(
      path.join(runtimeRoot, "out/jsoncDocument"),
    );
    assert.ok(!commands.includes("pythonProjectCreator.previewProjectSetup"));
    const { pickProjectSetup } = require(
      path.join(runtimeRoot, "out/projectSetupPreview"),
    );
    let picker;
    const setup = pickProjectSetup((p) => {
      picker = p;
    });
    const settle = async () => {
      const deadline = Date.now() + 5000;
      while (!picker?.enabled) {
        if (Date.now() > deadline) throw Error("Setup picker locked");
        await new Promise((r) => setTimeout(r, 50));
      }
      await new Promise((r) => setTimeout(r, 200));
    };
    await settle();
    assert.ok(picker.items.some((i) => i.id === "installation"));
    assert.ok(
      picker.items
        .filter((i) => ["installation", "editor"].includes(i.id))
        .every((i) => /^\d+\/\d+/.test(i.detail)),
    );
    picker.selectedItems = picker.selectedItems.filter((i) => i.id !== "git");
    await settle();
    assert.ok(!picker.selectedItems.some((i) => i.id === "git"));
    await vscode.commands.executeCommand(accept);
    const selectedSetup = await setup;
    assert.ok(!selectedSetup.has("git"));
    assert.ok(selectedSetup.has("open"));
    assert.ok(selectedSetup.has("task:tests"));
    const [modules, templates] = await Promise.all([
      loadModules(vscode.Uri.file(runtimeRoot)),
      loadTemplates(vscode.Uri.file(runtimeRoot)),
    ]);

    for (const manager of ["uv", "poetry", "pdm", "hatch", "conda"]) {
      const folder = await fs.mkdtemp(
        path.join(root, ".runtime-tests", "manager-host-"),
      );
      const config = {
        parentUri: vscode.Uri.file(folder),
        projectName: "host-demo",
        packageName: "host_demo",
        pythonVersion: "3.11",
        editor: {
          formatOnSave: "fix",
          documents: true,
          web: true,
          tasks: true,
          debug: true,
          typeChecking: true,
          extensions: "recommend",
        },
        projectManager: manager,
        pythonProvider: manager,
        template: templates.find((t) => t.id === "minimal"),
        profile: "custom",
        databricks: {
          bundleName: "host-demo",
          target: "dev",
          examples: true,
          extraExcludes: [],
        },
        modules: modules.filter((m) => m.id !== "spark-connect"),
        actions: {
          initializeGit: false,
          installPackages: false,
          openInVscode: false,
        },
      };
      const generated = await createProjectFiles(config, "3.11.15", undefined);
      assert.ok(
        await fs.readFile(
          path.join(generated.projectPath, "notebooks/databricks_start.ipynb"),
          "utf8",
        ),
      );
      const settings = parseJsoncObject(
        await fs.readFile(
          path.join(generated.projectPath, ".vscode/settings.json"),
          "utf8",
        ),
      );
      assert.equal(
        settings["[markdown]"]["editor.defaultFormatter"],
        "arkadiusz-pajda.python-project-creator",
      );
      assert.equal(settings["[python]"]["editor.formatOnSave"], true);
      assert.equal(settings["python.defaultInterpreterPath"], undefined);
      const taskConfig = parseJsoncObject(
        await fs.readFile(
          path.join(generated.projectPath, ".vscode/tasks.json"),
          "utf8",
        ),
      );
      assert.ok(taskConfig.tasks.some((task) => task.label === "PPC: Tests"));
      const launchConfig = parseJsoncObject(
        await fs.readFile(
          path.join(generated.projectPath, ".vscode/launch.json"),
          "utf8",
        ),
      );
      assert.equal(launchConfig.configurations[0].type, "debugpy");
      assert.ok(
        settings["ruff.interpreter"][0].includes(
          manager === "conda" ? ".conda" : ".venv",
        ),
      );
      assert.ok(
        await fs.readFile(
          path.join(
            generated.projectPath,
            "docs/guides/environment",
            manager + ".md",
          ),
          "utf8",
        ),
      );
    }
    const parent = await fs.mkdtemp(
      path.join(root, ".runtime-tests", "extension-host-"),
    );
    const options = {
      parentUri: vscode.Uri.file(parent),
      projectName: "host-demo",
      packageName: "host_demo",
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
    const target = await createProjectFiles(options, "3.11.15", undefined);
    const base = target.projectPath;
    const manifest = parseManifest(
      await fs.readFile(
        path.join(base, ".python-project-creator.json"),
        "utf8",
      ),
    );
    await fs.writeFile(
      path.join(base, ".vscode/settings.json"),
      '{ // real host manual settings\n"editor.fontSize":21,\n}\n',
    );
    const expanded = {
      ...options,
      modules: resolveModuleDependencies(
        modules.filter((m) => m.id !== "spark-connect").map((m) => m.id),
        modules,
      ),
    };
    await updateGeneratedProject(
      target,
      manifest,
      expanded,
      expanded.modules.filter((m) => m.id !== "spark-connect").map((m) => m.id),
      undefined,
      false,
    );
    const settings = await fs.readFile(
      path.join(base, ".vscode/settings.json"),
      "utf8",
    );
    assert.match(settings, /real host manual settings/);
    assert.equal(parseJsoncObject(settings)["editor.fontSize"], 21);
    const first = await fs.readFile(path.join(base, "pyproject.toml"), "utf8");
    await updateGeneratedProject(
      target,
      manifest,
      expanded,
      expanded.modules.filter((m) => m.id !== "spark-connect").map((m) => m.id),
      undefined,
      false,
    );
    assert.equal(
      await fs.readFile(path.join(base, "pyproject.toml"), "utf8"),
      first,
    );
    const wslParent = vscode.Uri.file(
      String.raw`\\wsl.localhost\Ubuntu-22.04\var\tmp\ppc-host-` + Date.now(),
    );
    await vscode.workspace.fs.createDirectory(wslParent);
    try {
      const { toVscodeWorkspaceUri, createProjectTarget } = require(
        path.join(runtimeRoot, "out/platform"),
      );
      const wslOptions = { ...options, parentUri: wslParent };
      const wslTarget = await createProjectFiles(
        wslOptions,
        "3.11.15",
        undefined,
      );
      assert.equal(wslTarget.kind, "wsl");
      assert.equal(wslTarget.distroName, "Ubuntu-22.04");
      const remote = toVscodeWorkspaceUri(wslTarget);
      assert.equal(remote.scheme, "vscode-remote");
      assert.equal(createProjectTarget(remote).linuxPath, wslTarget.linuxPath);
      const wslExpanded = { ...expanded, parentUri: wslParent };
      await updateGeneratedProject(
        wslTarget,
        manifest,
        wslExpanded,
        wslExpanded.modules
          .filter((m) => m.id !== "spark-connect")
          .map((m) => m.id),
        undefined,
        false,
      );
      const wslRead = async (name) =>
        new TextDecoder().decode(
          await vscode.workspace.fs.readFile(
            vscode.Uri.joinPath(wslTarget.projectUri, name),
          ),
        );
      const wslFirst = await wslRead("pyproject.toml");
      await updateGeneratedProject(
        wslTarget,
        manifest,
        wslExpanded,
        wslExpanded.modules
          .filter((m) => m.id !== "spark-connect")
          .map((m) => m.id),
        undefined,
        false,
      );
      assert.equal(await wslRead("pyproject.toml"), wslFirst);
      assert.equal((await wslRead(".python-version")).trim(), "3.11.15");
    } finally {
      assert.ok(
        wslParent.fsPath.startsWith(
          String.raw`\\wsl.localhost\Ubuntu-22.04\var\tmp\ppc-host-`,
        ),
      );
      await vscode.workspace.fs.delete(wslParent, {
        recursive: true,
        useTrash: false,
      });
    }

    await fs.writeFile(
      resultPath,
      JSON.stringify(
        {
          status: "passed",
          vscode: vscode.version,
          extensionPath: runtimeRoot,
          isTrusted: vscode.workspace.isTrusted,
          checks: [
            "five manager file-generation paths",
            "editor setup QuickPick acceptance and cancellation",
            "editor settings, tasks and debug configuration generation",
            "extension activation",
            "real QuickPick acceptance and cancellation",
            "creator commands including guide refresh",
            "actual workspace.fs creation",
            "add all compatible modules",
            "manual JSONC preservation",
            "idempotence",
            "WSL UNC file creation and all-module addition",
            "real Remote WSL URI roundtrip",
          ],
          base,
        },
        null,
        2,
      ),
    );
  } catch (error) {
    await fs.writeFile(
      resultPath,
      JSON.stringify(
        { status: "failed", error: String(error), stack: error.stack },
        null,
        2,
      ),
    );
    throw error;
  }
};
