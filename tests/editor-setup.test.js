const {
  test,
  assert,
  fs,
  path,
  os,
  Uri,
  mockVscode,
  sample,
  resourceRoot,
  parseManifest,
  parseJsoncObject,
  createProjectFiles,
  loadModules,
  loadTemplates,
  resolveModuleDependencies,
  updateGeneratedProject,
} = require("./helpers/managerHarness.cjs")();
const { renderVscodeSettings } = require("../out/vscodeConfig");
const { editorTasks, editorLaunch } = require("../out/editorTasks");
const {
  recommendedExtensionIds,
  offerRecommendedExtensionInstallation,
} = require("../out/vscodeExtensions");
const { mergeJsoncNamedEntries } = require("../out/jsoncDocument");
const editor = {
  formatOnSave: "format",
  documents: true,
  web: false,
  tasks: true,
  debug: true,
  typeChecking: true,
  extensions: "recommend",
};
const options = {
  projectManager: "uv",
  packageName: "demo",
  modules: [{ id: "ruff", recommendedExtensions: ["charliermarsh.ruff"] }],
  template: { id: "minimal", recommendedExtensions: ["ms-python.python"] },
  editor,
};
const windows = {
  kind: "windows",
  projectPath: "C:/project with spaces",
  projectUri: Uri.file("C:/project with spaces"),
};
const wsl = {
  kind: "wsl",
  distroName: "Ubuntu",
  linuxPath: "/home/a/project with spaces",
  projectUri: Uri.file("/tmp/project"),
};

test("editor modes route languages, retain runtime selection and distinguish format from fixes", () => {
  for (const mode of ["off", "format", "fix"]) {
    const text = renderVscodeSettings(windows, {
      ...options,
      editor: { ...editor, formatOnSave: mode },
    });
    const settings = parseJsoncObject(text);
    assert.match(text, /\/\/ Formatting/);
    assert.equal(settings["python.defaultInterpreterPath"], undefined);
    assert.equal(settings["[python]"]["editor.formatOnSave"], mode !== "off");
    assert.equal(
      settings["[python]"]["editor.codeActionsOnSave"]["source.fixAll.ruff"],
      mode === "fix" ? "explicit" : "never",
    );
    assert.equal(
      settings["[markdown]"]["editor.defaultFormatter"],
      "arkadiusz-pajda.python-project-creator",
    );
    assert.equal(
      settings["[jsonc]"]["editor.defaultFormatter"],
      "vscode.json-language-features",
    );
    assert.equal(settings["[toml]"]["editor.formatOnSave"], mode !== "off");
    assert.equal(
      settings["[markdown]"]["editor.codeActionsOnSave"]["source.fixAll.ruff"],
      "never",
    );
    assert.equal(
      settings["[quarto]"]["editor.codeActionsOnSave"][
        "source.organizeImports"
      ],
      "never",
    );
    assert.equal(settings["[sql]"], undefined);
    assert.equal(settings["[julia]"], undefined);
    assert.equal(settings["[javascript]"]["editor.formatOnSave"], false);
    assert.equal(settings["editor.rulers"], undefined);
  }
  const minimal = parseJsoncObject(
    renderVscodeSettings(windows, {
      ...options,
      modules: [],
      editor: {
        ...editor,
        documents: false,
        tasks: false,
        debug: false,
        typeChecking: false,
      },
    }),
  );
  assert.equal(minimal["[markdown]"]["editor.formatOnSave"], false);
  assert.equal(minimal["python.analysis.typeCheckingMode"], "off");
});

test("extension selection is conditional, unique, and built-in formatters need no install", () => {
  const ids = recommendedExtensionIds(options);
  for (const id of [
    "ms-python.python",
    "ms-python.debugpy",
    "ms-python.vscode-pylance",
    "esbenp.prettier-vscode",
    "tamasfe.even-better-toml",
  ])
    assert.ok(ids.includes(id));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(!ids.includes("vscode.json-language-features"));
  const bare = {
    ...options,
    modules: [],
    editor: {
      ...editor,
      documents: false,
      web: true,
      debug: false,
      typeChecking: false,
    },
  };
  assert.deepEqual(recommendedExtensionIds(bare), [
    "ms-python.python",
    "esbenp.prettier-vscode",
  ]);
  const settings = parseJsoncObject(renderVscodeSettings(windows, bare));
  assert.equal(
    settings["[typescriptreact]"]["editor.defaultFormatter"],
    "esbenp.prettier-vscode",
  );
});

test("manager task matrix uses isolated project Python and WSL exec argument boundaries", () => {
  for (const manager of ["uv", "poetry", "pdm", "hatch", "conda"]) {
    const opts = {
      ...options,
      projectManager: manager,
      projectManagerExecutable: "C:/tools with spaces/manager.exe",
    };
    const tasks = editorTasks(windows, opts);
    const sync = tasks.find((t) => t.label === "PPC: Synchronize dependencies");
    assert.equal(sync.command, opts.projectManagerExecutable);
    assert.equal(sync.type, "process");
    const lint = tasks.find((t) => t.label === "PPC: Ruff lint");
    assert.equal(
      lint.command,
      manager === "conda"
        ? "${workspaceFolder}/.conda/python.exe"
        : "${workspaceFolder}/.venv/Scripts/python.exe",
    );
    assert.deepEqual(lint.args, ["-m", "ruff", "check", "."]);
    assert.ok(!tasks.some((t) => t.label === "PPC: Tests"));
    const remote = editorTasks(wsl, {
      ...opts,
      projectManagerExecutable: "/home/a/tool with spaces",
    });
    const check = remote.find((t) => t.label === "PPC: Ruff lint");
    assert.deepEqual(check.windows.args.slice(0, 6), [
      "--distribution",
      "Ubuntu",
      "--cd",
      wsl.linuxPath,
      "--exec",
      check.command,
    ]);
    assert.equal(
      check.command,
      `${wsl.linuxPath}/${manager === "conda" ? ".conda" : ".venv"}/bin/python`,
    );
    const all = tasks.find((t) => t.label === "PPC: Check all");
    assert.equal(all.dependsOrder, "sequence");
    assert.ok(
      all.dependsOn.every((label) =>
        tasks.some((task) => task.label === label),
      ),
    );
  }
  assert.deepEqual(editorTasks(windows, { ...options, editor: undefined }), []);
  assert.deepEqual(editorLaunch({ ...options, editor: undefined }), []);
  assert.equal(editorLaunch(options)[0].python, undefined);
});

test("task merge preserves JSONC, stays idempotent and refuses conflicts or invalid arrays", () => {
  const manual =
    '{ // keep me\n "tasks": [{"label":"My task","command":"custom"}], }';
  const desired = [
    { label: "PPC: Tests", command: "python", args: ["-m", "pytest"] },
  ];
  const merged = mergeJsoncNamedEntries(manual, "tasks", "label", desired);
  assert.match(merged, /keep me/);
  assert.equal(parseJsoncObject(merged).tasks[0].command, "custom");
  assert.equal(
    mergeJsoncNamedEntries(merged, "tasks", "label", desired),
    merged,
  );
  assert.throws(
    () =>
      mergeJsoncNamedEntries(merged, "tasks", "label", [
        { ...desired[0], command: "other" },
      ]),
    /differs/,
  );
  assert.throws(
    () => mergeJsoncNamedEntries('{"tasks":{}}', "tasks", "label", desired),
    /Invalid/,
  );
  assert.throws(
    () =>
      mergeJsoncNamedEntries(
        '{"tasks":[{"label":"x"},{"label":"x"}]}',
        "tasks",
        "label",
        desired,
      ),
    /Duplicate/,
  );
});

test("manifest validates and preserves editor choices, accepting older manifests", () => {
  assert.deepEqual(
    parseManifest(JSON.stringify({ ...sample, editor })).editor,
    editor,
  );
  assert.equal(parseManifest(JSON.stringify(sample)).editor, undefined);
  for (const change of [
    { formatOnSave: "sometimes" },
    { tasks: "yes" },
    { extensions: "silent" },
  ])
    assert.throws(
      () =>
        parseManifest(
          JSON.stringify({ ...sample, editor: { ...editor, ...change } }),
        ),
      /invalid/,
    );
});

test("new project generates JSONC/tasks/launch; adding a module preserves manual settings", async () => {
  const [modules, templates] = await Promise.all([
    loadModules(resourceRoot),
    loadTemplates(resourceRoot),
  ]);
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-editor-"));
  try {
    const opts = {
      ...options,
      parentUri: Uri.file(root),
      projectName: "demo",
      pythonVersion: "3.11",
      profile: "custom",
      template: templates.find((t) => t.id === "minimal"),
      modules: resolveModuleDependencies(["ruff"], modules),
      actions: {
        initializeGit: false,
        installPackages: false,
        openInVscode: false,
      },
    };
    const target = await createProjectFiles(opts, "3.11.15");
    const read = (file) => fs.readFile(path.join(root, "demo", file), "utf8");
    const manifest = parseManifest(await read(".python-project-creator.json"));
    assert.deepEqual(manifest.editor, editor);
    assert.match(await read(".vscode/settings.json"), /\/\/ Formatting/);
    assert.equal(
      parseJsoncObject(await read(".vscode/launch.json")).configurations.length,
      1,
    );
    const settings =
      '{ // manual\n "[python]": {"editor.formatOnSave":false}, "my.setting":42 }';
    await fs.writeFile(path.join(root, "demo/.vscode/settings.json"), settings);
    const next = {
      ...opts,
      modules: resolveModuleDependencies(["ruff", "pytest"], modules),
    };
    await updateGeneratedProject(
      target,
      manifest,
      next,
      ["pytest"],
      undefined,
      false,
    );
    const merged = parseJsoncObject(await read(".vscode/settings.json"));
    assert.equal(merged["[python]"]["editor.formatOnSave"], false);
    assert.equal(merged["my.setting"], 42);
    assert.equal(
      parseJsoncObject(await read(".vscode/tasks.json")).tasks.filter(
        (t) => t.label === "PPC: Tests",
      ).length,
      1,
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("extension opt-out makes no installation calls; explicit choice avoids repeat prompt and reports partial failure", async () => {
  const ext = mockVscode.extensions,
    commands = mockVscode.commands;
  const info = mockVscode.window.showInformationMessage,
    warn = mockVscode.window.showWarningMessage;
  const calls = [],
    lines = [],
    warnings = [];
  const token = { isCancellationRequested: false };
  try {
    mockVscode.extensions = { all: [{ id: "MS-PYTHON.PYTHON" }] };
    mockVscode.commands = {
      executeCommand: async (_command, id) => {
        calls.push(id);
        if (id === "ms-python.debugpy") throw Error("install failed");
      },
    };
    mockVscode.window.showInformationMessage = async () => {
      throw Error("repeat prompt");
    };
    mockVscode.window.showWarningMessage = async (text) => warnings.push(text);
    const output = { appendLine: (line) => lines.push(line) };
    await offerRecommendedExtensionInstallation(
      windows,
      options,
      output,
      token,
    );
    assert.equal(calls.length, 0);
    await offerRecommendedExtensionInstallation(
      windows,
      { ...options, editor: { ...editor, extensions: "install" } },
      output,
      token,
    );
    assert.ok(!calls.includes("ms-python.python"));
    assert.ok(calls.includes("tamasfe.even-better-toml"));
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /ms-python.debugpy/);
    assert.match(lines.at(-1), /4\/5 completed/);
  } finally {
    mockVscode.extensions = ext;
    mockVscode.commands = commands;
    mockVscode.window.showInformationMessage = info;
    mockVscode.window.showWarningMessage = warn;
  }
});

test("owned task updates require unchanged bytes, including comments", () => {
  const { jsoncEntryHashes } = require("../out/jsoncDocument");
  const original = '{"tasks":[{"label":"PPC: All","dependsOn":["one"]}]}';
  const owned = jsoncEntryHashes(original, "tasks", "label");
  const desired = [{ label: "PPC: All", dependsOn: ["one", "two"] }];
  const updated = mergeJsoncNamedEntries(
    original,
    "tasks",
    "label",
    desired,
    owned,
  );
  assert.deepEqual(parseJsoncObject(updated).tasks[0].dependsOn, [
    "one",
    "two",
  ]);
  assert.throws(
    () =>
      mergeJsoncNamedEntries(
        original.replace('"dependsOn"', '/* manual */"dependsOn"'),
        "tasks",
        "label",
        desired,
        owned,
      ),
    /differs/,
  );
});

test("task conflict aborts the staged project update without touching unrelated files", async () => {
  const [modules, templates] = await Promise.all([
    loadModules(resourceRoot),
    loadTemplates(resourceRoot),
  ]);
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-editor-conflict-"));
  try {
    const opts = {
      ...options,
      parentUri: Uri.file(root),
      projectName: "demo",
      pythonVersion: "3.11",
      profile: "custom",
      template: templates.find((t) => t.id === "minimal"),
      modules: resolveModuleDependencies(["ruff"], modules),
      actions: {
        initializeGit: false,
        installPackages: false,
        openInVscode: false,
      },
    };
    const target = await createProjectFiles(opts, "3.11.15");
    const files = [
      "pyproject.toml",
      ".python-project-creator.json",
      ".vscode/settings.json",
      ".vscode/.python-project-creator-editor.json",
    ];
    const contents = await Promise.all(
      files.map((file) => fs.readFile(path.join(root, "demo", file), "utf8")),
    );
    const tasksPath = path.join(root, "demo/.vscode/tasks.json");
    const tasks = parseJsoncObject(await fs.readFile(tasksPath, "utf8"));
    tasks.tasks.find((t) => t.label === "PPC: Check all").dependsOn = [
      "My task",
    ];
    await fs.writeFile(tasksPath, JSON.stringify(tasks));
    await assert.rejects(
      updateGeneratedProject(
        target,
        parseManifest(contents[1]),
        {
          ...opts,
          modules: resolveModuleDependencies(["ruff", "pytest"], modules),
        },
        ["pytest"],
        undefined,
        false,
      ),
      /differs/,
    );
    for (let i = 0; i < files.length; i++)
      assert.equal(
        await fs.readFile(path.join(root, "demo", files[i]), "utf8"),
        contents[i],
      );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("opting out creates neither tasks nor launch configuration", async () => {
  const { planEditorFiles } = require("../out/editorTasks");
  await planEditorFiles(
    windows,
    { ...options, editor: { ...editor, tasks: false, debug: false } },
    {
      uriExists: async () => {
        throw Error("unexpected I/O");
      },
      writeText: async () => {
        throw Error("unexpected write");
      },
    },
  );
});

test("one Project setup checklist maps action/editor choices and supports empty selection and cancellation", async () => {
  const { chooseProjectSetup } = require("../out/editorWizard");
  const previous = mockVscode.window.showQuickPick;
  try {
    mockVscode.window.showQuickPick = async (items, settings) => {
      assert.match(settings.title, /Step 8: Project setup/);
      assert.equal(settings.canPickMany, true);
      assert.ok(
        !items.some((item) =>
          ["documents", "web", "typeChecking"].includes(item.key),
        ),
      );
      assert.equal(items.find((i) => i.key === "extensions").picked, true);
      assert.equal(items.find((i) => i.key === "formatOnSave").picked, true);
      return items.filter((i) =>
        [
          "extensions",
          "formatOnSave",
          "documents",
          "tasks",
          "installPackages",
        ].includes(i.key),
      );
    };
    const result = await chooseProjectSetup({});
    assert.equal(result.editor.extensions, "install");
    assert.equal(result.editor.formatOnSave, "format");
    assert.equal(result.editor.documents, true);
    assert.equal(result.editor.web, true);
    assert.equal(result.editor.typeChecking, true);
    assert.equal(result.actions.installPackages, true);
    assert.equal(result.actions.openInVscode, false);
    mockVscode.window.showQuickPick = async () => [];
    assert.equal((await chooseProjectSetup({})).editor.formatOnSave, "off");
    mockVscode.window.showQuickPick = async () => undefined;
    assert.equal(await chooseProjectSetup({}), undefined);
  } finally {
    mockVscode.window.showQuickPick = previous;
  }
});

test("format and fix switches operate independently while legacy fix mode remains supported", () => {
  for (const format of [false, true])
    for (const fix of [false, true]) {
      const settings = parseJsoncObject(
        renderVscodeSettings(windows, {
          ...options,
          editor: {
            ...editor,
            formatOnSave: format ? "format" : "off",
            fixOnSave: fix,
          },
        }),
      );
      assert.equal(settings["[python]"]["editor.formatOnSave"], format);
      assert.equal(settings["[markdown]"]["editor.formatOnSave"], format);
      assert.equal(
        settings["[python]"]["editor.codeActionsOnSave"]["source.fixAll.ruff"],
        fix ? "explicit" : "never",
      );
    }
  assert.throws(
    () =>
      parseManifest(
        JSON.stringify({ ...sample, editor: { ...editor, fixOnSave: "yes" } }),
      ),
    /invalid/,
  );
});

test("no Ruff blocks inherited Python save actions while other languages retain formatting", () => {
  const settings = parseJsoncObject(
    renderVscodeSettings(windows, {
      ...options,
      modules: [],
      editor: { ...editor, formatOnSave: "format", fixOnSave: true },
    }),
  );
  const python = settings["[python]"];
  assert.equal(python["editor.formatOnSave"], false);
  for (const action of [
    "source.fixAll",
    "source.organizeImports",
    "source.fixAll.ruff",
    "source.organizeImports.ruff",
  ])
    assert.equal(python["editor.codeActionsOnSave"][action], "never");
  assert.equal(settings["[markdown]"]["editor.formatOnSave"], true);
  assert.equal(settings["ruff.interpreter"], undefined);
});

test("save policy matrix blocks inherited notebook actions and separates module/format/fix choices", () => {
  for (const ruff of [false, true])
    for (const jupyter of [false, true])
      for (const format of [false, true])
        for (const fix of [false, true]) {
          const modules = [
            ...(ruff ? [{ id: "ruff" }] : []),
            ...(jupyter ? [{ id: "jupyter" }] : []),
          ];
          const settings = parseJsoncObject(
            renderVscodeSettings(windows, {
              ...options,
              modules,
              editor: {
                ...editor,
                formatOnSave: format ? "format" : "off",
                fixOnSave: fix,
              },
            }),
          );
          assert.equal(
            settings["[python]"]["editor.formatOnSave"],
            ruff && format,
          );
          assert.equal(settings["[markdown]"]["editor.formatOnSave"], format);
          assert.equal(
            settings["notebook.formatOnSave.enabled"],
            ruff && jupyter && format,
          );
          assert.equal(
            settings["notebook.codeActionsOnSave"]["source.fixAll"],
            undefined,
          );
          assert.equal(
            settings["notebook.codeActionsOnSave"][
              "notebook.source.fixAll.ruff"
            ],
            ruff && jupyter && fix ? "explicit" : "never",
          );
          assert.equal(
            settings["notebook.codeActionsOnSave"]["notebook.source.fixAll"],
            "never",
          );
          assert.equal(
            settings["notebook.codeActionsOnSave"][
              "notebook.source.organizeImports"
            ],
            "never",
          );
          assert.ok(
            Object.keys(settings["notebook.codeActionsOnSave"]).every((key) =>
              key.startsWith("notebook.source."),
            ),
          );
          if (!ruff || !fix)
            assert.equal(
              settings["[python]"]["editor.codeActionsOnSave"]["source.fixAll"],
              "never",
            );
        }
});

test("disabled document/web/type/testing features override active profile settings without recommending their tools", () => {
  const opts = {
    ...options,
    modules: [],
    editor: {
      ...editor,
      documents: false,
      web: false,
      typeChecking: false,
      debug: false,
      tasks: false,
      formatOnSave: "format",
      fixOnSave: true,
    },
  };
  const settings = parseJsoncObject(renderVscodeSettings(windows, opts));
  for (const language of [
    "json",
    "jsonc",
    "markdown",
    "yaml",
    "toml",
    "quarto",
    "html",
    "css",
    "scss",
    "javascript",
    "javascriptreact",
    "typescript",
    "typescriptreact",
  ]) {
    const inherited = {
      "editor.formatOnSave": true,
      ...settings[`[${language}]`],
    };
    assert.equal(inherited["editor.formatOnSave"], false);
  }
  assert.equal(settings["python.analysis.typeCheckingMode"], "off");
  assert.equal(settings["python.testing.pytestEnabled"], false);
  assert.equal(settings["python.testing.unittestEnabled"], false);
  assert.equal(settings["notebook.formatOnSave.enabled"], false);
  assert.ok(!recommendedExtensionIds(opts).includes("esbenp.prettier-vscode"));
  assert.deepEqual(editorTasks(windows, opts), []);
  assert.deepEqual(editorLaunch(opts), []);
  const enabled = parseJsoncObject(
    renderVscodeSettings(windows, {
      ...options,
      modules: [{ id: "pytest" }, { id: "quarto" }],
      editor: { ...editor },
    }),
  );
  assert.equal(enabled["python.testing.pytestEnabled"], true);
  assert.equal(enabled["[quarto]"]["editor.formatOnSave"], true);
});

test("individual task selection generates only compatible choices and valid aggregate dependencies", () => {
  const allOptions = {
    ...options,
    modules: [{ id: "ruff" }, { id: "pytest" }, { id: "mypy" }],
  };
  const subset = editorTasks(windows, {
    ...allOptions,
    editor: { ...editor, taskIds: ["tests", "check-all", "build"] },
  });
  assert.deepEqual(
    subset.map((task) => task.label),
    ["PPC: Tests", "PPC: Check all"],
  );
  assert.deepEqual(subset[1].dependsOn, ["PPC: Tests"]);
  assert.ok(subset.every((task) => task.detail.length > 10));
  assert.deepEqual(
    editorTasks(windows, { ...allOptions, editor: { ...editor, taskIds: [] } }),
    [],
  );
  assert.deepEqual(
    editorTasks(windows, {
      ...allOptions,
      editor: { ...editor, taskIds: ["check-all"] },
    }),
    [],
  );
  for (const projectManager of ["hatch", "conda"]) {
    const tasks = editorTasks(windows, {
      ...allOptions,
      projectManager,
      editor: { ...editor, taskIds: ["install-dependencies"] },
    });
    assert.equal(tasks.length, 3);
    assert.ok(
      tasks
        .at(-1)
        .dependsOn.every((label) => tasks.some((task) => task.label === label)),
    );
  }
  const noTools = editorTasks(windows, {
    ...allOptions,
    modules: [],
    editor: {
      ...editor,
      taskIds: ["lint", "tests", "types", "build", "check-all"],
    },
  });
  assert.deepEqual(noTools, []);
});

test("manifest persists selected tasks, rejects invalid IDs and keeps legacy defaults", () => {
  const choices = { ...editor, taskIds: ["tests", "format-check"] };
  assert.deepEqual(
    parseManifest(JSON.stringify({ ...sample, editor: choices })).editor
      .taskIds,
    choices.taskIds,
  );
  for (const taskIds of [["unknown"], ["tests", "tests"], "tests"])
    assert.throws(
      () =>
        parseManifest(
          JSON.stringify({ ...sample, editor: { ...editor, taskIds } }),
        ),
      /invalid/,
    );
  assert.equal(
    parseManifest(JSON.stringify({ ...sample, editor })).editor.taskIds,
    undefined,
  );
});

test("task picker subset is mapped into editor options rather than restored by the parent group", async () => {
  const ui = require("../out/projectSetupPreview");
  const previous = ui.pickProjectSetup;
  try {
    ui.pickProjectSetup = async () => new Set(["task:tests", "task:check-all"]);
    const result = await require("../out/editorWizard").chooseProjectSetup({});
    assert.equal(result.editor.tasks, true);
    assert.deepEqual(result.editor.taskIds, ["tests", "check-all"]);
    assert.deepEqual(
      editorTasks(windows, {
        ...options,
        modules: [{ id: "pytest" }],
        editor: result.editor,
      }).map((task) => task.label),
      ["PPC: Tests", "PPC: Check all"],
    );
  } finally {
    ui.pickProjectSetup = previous;
  }
});
