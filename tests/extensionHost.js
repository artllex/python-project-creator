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
    const { previewProjectSetup } = require(
      path.join(runtimeRoot, "out/projectSetupPreview"),
    );
    let previewPicker, togglePreview;
    const preview = previewProjectSetup((picker, toggle) => {
      previewPicker = picker;
      togglePreview = toggle;
    });
    const waitPreview = async () => {
      const deadline = Date.now() + 5000;
      while (!previewPicker.enabled) {
        if (Date.now() > deadline)
          throw new Error("Preview selection echo timed out");
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      await new Promise((resolve) => setTimeout(resolve, 150));
    };
    await waitPreview();
    assert.equal(previewPicker.selectedItems.length, 7);
    togglePreview();
    await waitPreview();
    assert.equal(previewPicker.selectedItems.length, 9);
    previewPicker.selectedItems = previewPicker.selectedItems.filter(
      (item) => item.id !== "fix",
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    await waitPreview();
    assert.ok(!previewPicker.selectedItems.some((item) => item.id === "fix"));
    togglePreview();
    await waitPreview();
    togglePreview();
    await waitPreview();
    assert.ok(previewPicker.selectedItems.some((item) => item.id === "format"));
    assert.ok(previewPicker.selectedItems.some((item) => item.id === "git"));
    assert.ok(!previewPicker.selectedItems.some((item) => item.id === "fix"));
    for (const id of [
      "git",
      "packages",
      "open",
      "extensions",
      "tasks",
      "debug",
      "format",
      "save",
    ]) {
      previewPicker.selectedItems = previewPicker.items.filter(
        (item) => item.kind !== vscode.QuickPickItemKind.Separator,
      );
      await new Promise((resolve) => setTimeout(resolve, 150));
      await waitPreview();
      previewPicker.selectedItems = previewPicker.selectedItems.filter(
        (item) => item.id !== id,
      );
      await new Promise((resolve) => setTimeout(resolve, 150));
      await waitPreview();
      assert.equal(
        previewPicker.enabled,
        true,
        `Picker locked after unchecking ${id}`,
      );
      assert.ok(
        !previewPicker.selectedItems.some((item) => item.id === id),
        `Selection retained after removing ${id}: ${previewPicker.selectedItems.map((item) => item.id).join(",")}`,
      );
    }
    togglePreview("tasks");
    await waitPreview();
    const taskRows = previewPicker.items.filter((item) =>
      item.id.startsWith("task:"),
    );
    assert.equal(taskRows.length, 10);
    assert.ok(taskRows.every((item) => item.detail.length > 10));
    previewPicker.selectedItems = previewPicker.items.filter(
      (item) => item.kind !== vscode.QuickPickItemKind.Separator,
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    await waitPreview();
    previewPicker.selectedItems = previewPicker.selectedItems.filter(
      (item) => item.id !== "task:tests",
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    await waitPreview();
    assert.ok(
      !previewPicker.selectedItems.some((item) => item.id === "task:tests"),
    );
    togglePreview("tasks");
    await waitPreview();
    togglePreview("tasks");
    await waitPreview();
    assert.ok(
      !previewPicker.selectedItems.some((item) => item.id === "task:tests"),
    );
    assert.ok(
      previewPicker.selectedItems.some((item) => item.id === "task:lint"),
    );
    previewPicker.selectedItems = [];
    await new Promise((resolve) => setTimeout(resolve, 200));
    await waitPreview();
    togglePreview("tasks");
    await waitPreview();
    assert.equal(previewPicker.enabled, true);
    togglePreview("tasks");
    await waitPreview();
    assert.equal(previewPicker.selectedItems.length, 0);
    previewPicker.hide();
    await preview;
    const { chooseProjectSetup } = require(
      path.join(runtimeRoot, "out/editorWizard"),
    );
    const editorChoice = chooseProjectSetup({});
    for (let step = 0; step < 1; step++) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      await vscode.commands.executeCommand(accept);
    }
    const chosenEditor = await editorChoice;
    assert.equal(chosenEditor.editor.formatOnSave, "format");
    assert.equal(chosenEditor.editor.tasks, true);
    assert.equal(chosenEditor.editor.extensions, "install");
    const editorCancelled = chooseProjectSetup({});
    await new Promise((resolve) => setTimeout(resolve, 200));
    await vscode.commands.executeCommand(cancel);
    assert.equal(await editorCancelled, undefined);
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
