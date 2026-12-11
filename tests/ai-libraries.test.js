const test = require("node:test");
const assert = require("node:assert/strict");
const { createVscodeMock, withVscode, Uri } = require("./helpers/vscode.cjs");
const mock = createVscodeMock();
mock.ThemeIcon = class {
  constructor(id) {
    this.id = id;
  }
};
const {
  parser,
  ai,
  runtime,
  selection,
  capabilities,
  dependencies,
  assets,
  templates,
  modules,
  picker,
} = withVscode(mock, () => ({
  parser: require("../out/additionalRequirements"),
  ai: require("../out/aiOptions"),
  runtime: require("../out/aiRuntime"),
  selection: require("../out/templateSelection"),
  capabilities: require("../out/capabilityPicker"),
  dependencies: require("../out/projectDependencies"),
  assets: require("../out/moduleAssets"),
  templates: require("../out/templateRepository"),
  modules: require("../out/moduleRepository"),
  picker: require("../out/libraryPicker"),
}));
const root = Uri.file(require("node:path").resolve(__dirname, ".."));
const token = {
  isCancellationRequested: false,
  onCancellationRequested: () => ({ dispose() {} }),
};
const output = { appendLine() {} };

test("requirements import preserves extras, version bounds, comments and JSON; rejects command/path input", () => {
  assert.deepEqual(
    parser.parseAdditionalRequirements(
      "requests, rich>=13, numpy>=1.26,<3, uvicorn[standard,foo]>=0.20\n# comment\npandas == 2.2.* # pinned",
    ),
    [
      "requests",
      "rich>=13",
      "numpy>=1.26,<3",
      "uvicorn[standard,foo]>=0.20",
      "pandas == 2.2.*",
    ],
  );
  assert.deepEqual(
    parser.parseAdditionalRequirements('["requests", "requests", "rich>=13"]'),
    ["requests", "rich>=13"],
  );
  for (const value of [
    "-r req.txt",
    "--index-url https://evil.test",
    "pkg @ https://evil.test/a.whl",
    "../local",
    'x; python_version>="3"',
    "x\n$(whoami)",
    "[1]",
    '["x",false]',
    "x".repeat(262145),
  ])
    assert.throws(
      () => parser.parseAdditionalRequirements(value),
      value.slice(0, 40),
    );
  assert.throws(
    () =>
      parser.parseAdditionalRequirements(
        Array.from({ length: 201 }, (_, i) => "pkg" + i).join(","),
      ),
    /200/,
  );
  assert.equal(parser.validAdditionalRequirements(["x>=1,<2"]), true);
  assert.equal(parser.validAdditionalRequirements([" x"]), false);
});
test("official wheel source and cache validation exclude alternate hosts, paths, credentials and injected requirements", () => {
  const good =
    "torch @ https://download.pytorch.org/whl/cpu/torch-2.9.0%2Bcpu-cp311-cp311-win_amd64.whl";
  assert.ok(
    ai.validAiOptions({
      torchIndex: "https://download.pytorch.org/whl/cpu",
      wheelRequirements: [good],
      wheelTarget: "win32:cp311:amd64",
    }),
  );
  for (const req of [
    good + "\nevil",
    good.replace("/cpu/", "/cu128/"),
    good.replace("download.pytorch.org", "download.pytorch.org.evil.test"),
    good.replace("https://", "https://user:pass@"),
    good + "?token=x",
    good.replace("/cpu/", "/cpu/../"),
  ])
    assert.equal(
      ai.validAiOptions({
        torchIndex: "https://download.pytorch.org/whl/cpu",
        wheelRequirements: [req],
      }),
      false,
      req,
    );
  assert.equal(ai.validAiOptions({ kerasBackend: "other" }), false);
  assert.equal(
    ai.officialTorchIndex("https://download.pytorch.org/whl/cpu --evil"),
    false,
  );
});
test("wheel selector matches ABI, OS, source and stable versions", () => {
  const anchor = (file) =>
    `<a href="https://download.pytorch.org/whl/cpu/${file}">${file}</a>`;
  const html = [
    "torch-2.8.0%2Bcpu-cp311-cp311-win_amd64.whl",
    "torch-2.9.0%2Bcpu-cp311-cp311-win_amd64.whl",
    "torch-2.10.0rc1-cp311-cp311-win_amd64.whl",
    "torch-2.10.0-cp312-cp312-win_amd64.whl",
    "torch-2.10.0-cp311-cp311-manylinux_2_28_x86_64.whl",
  ]
    .map(anchor)
    .join("\n");
  assert.match(
    runtime.selectTorchWheel(
      html,
      "https://download.pytorch.org/whl/cpu/torch",
      "torch",
      "cp311",
      "win32",
      "amd64",
    ),
    /2.9.0/,
  );
  assert.match(
    runtime.selectTorchWheel(
      html,
      "https://download.pytorch.org/whl/cpu/torch",
      "torch",
      "cp311",
      "linux",
      "x86_64",
    ),
    /2.10.0/,
  );
  assert.throws(
    () =>
      runtime.selectTorchWheel(
        html,
        "https://download.pytorch.org/whl/cpu/torch",
        "torch",
        "cp313",
        "win32",
        "amd64",
      ),
    /No stable/,
  );
});
test("Keras backend installs its selected framework, supports cancellation and blocks native Windows TF CUDA", async () => {
  const all = await templates.loadTemplates(root);
  const t = {
    ...selection.selectTemplateLibraries(
      all.find((t) => t.id === "minimal"),
      ["keras"],
    ),
    additionalRequirements: ["rich"],
  };
  mock.window.showQuickPick = async (items, o) =>
    o.title === "Keras backend"
      ? items.find((i) => i.value === "torch")
      : items[0];
  const result = await ai.chooseAiOptions(t);
  assert.deepEqual(result.selectedLibraryIds, ["torch", "keras"]);
  assert.deepEqual(result.additionalRequirements, ["rich"]);
  assert.equal(result.ai.kerasBackend, "torch");
  assert.match(result.ai.torchIndex, /cpu$/);
  mock.window.showQuickPick = async () => undefined;
  assert.equal(await ai.chooseAiOptions(t), undefined);
  await assert.rejects(
    runtime.prepareAiRuntime(
      {
        template: {
          ai: { tensorflowGpu: true },
          runtimeDependencies: ["tensorflow"],
        },
      },
      { kind: "windows" },
      {},
      output,
      token,
    ),
    /Linux\/WSL/,
  );
});
test("provider adapters are conditional and SDK selection does not imply a provider during adoption", async () => {
  const mods = await modules.loadModules(root);
  const { detectExistingModules } = withVscode(mock, () =>
    require("../out/moduleDetection"),
  );
  const detected = await detectExistingModules(
    root,
    '[project]\nname="demo"\ndependencies=["openai"]\n[dependency-groups]\ndev=[]\n',
    mods,
  );
  assert.ok(!detected.includes("ai-openai"));
  assert.ok(!detected.includes("ai-azure-openai"));
  const template = {
    runtimeDependencies: [],
    devDependencies: [],
    additionalRequirements: ["rich>=13"],
  };
  const selected = mods.filter((m) =>
    [
      "ai-openai",
      "ai-azure-openai",
      "ai-gemini",
      "ai-langgraph",
      "ai-llamaindex",
    ].includes(m.id),
  );
  const deps = dependencies.effectiveRuntimeDependencies({
    template,
    modules: selected,
  });
  for (const name of [
    "openai",
    "google-genai",
    "langchain-openai",
    "langchain-google-genai",
    "llama-index-llms-openai",
    "llama-index-llms-azure-openai",
    "llama-index-llms-google-genai",
    "rich>=13",
  ])
    assert.ok(deps.includes(name), name);
  assert.equal(deps.filter((d) => d === "openai").length, 1);
  assert.deepEqual(
    dependencies.effectiveRuntimeDependencies({
      template: { runtimeDependencies: [], devDependencies: [] },
      modules: [],
    }),
    [],
  );
});
test("moved capabilities are absent in Step 3 and presets allow deselecting every recommendation", async () => {
  const all = await templates.loadTemplates(root);
  const mods = await modules.loadModules(root);
  const t = selection.selectTemplateLibraries(
    all.find((t) => t.id === "data-science"),
    ["pandas", "openpyxl", "matplotlib"],
  );
  assert.deepEqual(t.selectedLibraryIds, ["pandas"]);
  assert.ok(t.defaultCapabilityIds.includes("excel-openpyxl"));
  mock.window.showQuickPick = async (items) => {
    assert.ok(
      items.some((i) => i.picked && i.module?.id === "plot-matplotlib"),
    );
    return [];
  };
  assert.deepEqual(
    await capabilities.chooseCapabilities(mods, t.defaultCapabilityIds),
    [],
  );
});
test("additional constraints and AI choices persist across generation and update for every manager", async () => {
  const fs = require("node:fs/promises"),
    path = require("node:path"),
    os = require("node:os");
  const io = withVscode(mock, () => ({
    create: require("../out/projectFiles").createProjectFiles,
    update: require("../out/projectUpdater").updateGeneratedProject,
    parse: require("../out/projectAdoption").parseManifest,
  }));
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-ai-persist-"));
  try {
    const ts = await templates.loadTemplates(root),
      mods = await modules.loadModules(root);
    for (const manager of ["uv", "poetry", "pdm", "hatch", "conda"]) {
      const template = {
        ...selection.selectTemplateLibraries(
          ts.find((t) => t.id === "minimal"),
          ["numpy", "keras", "torch"],
        ),
        additionalRequirements: parser.parseAdditionalRequirements(
          "numpy>=1.26,numpy<3,rich>=13",
        ),
        ai: {
          kerasBackend: "torch",
          torchIndex: "https://download.pytorch.org/whl/cpu",
        },
      };
      const options = {
        parentUri: Uri.file(parent),
        projectName: "ai-" + manager,
        packageName: "ai_example",
        pythonVersion: "3.12",
        projectManager: manager,
        pythonProvider: manager === "conda" ? "conda" : "uv",
        template,
        profile: "custom",
        modules: mods.filter((m) =>
          ["ai-openai", "ai-langchain"].includes(m.id),
        ),
        actions: {
          initializeGit: false,
          installPackages: false,
          openInVscode: false,
        },
      };
      const target = await io.create(options, "3.12.13");
      const read = (name) =>
        fs.readFile(path.join(target.projectPath, name), "utf8");
      const toml = await read("pyproject.toml");
      assert.match(toml, /numpy>=1.26,<3/);
      assert.doesNotMatch(toml, /"numpy"/);
      assert.match(toml, /langchain-openai/);
      const manifest = io.parse(await read(".python-project-creator.json"));
      assert.deepEqual(manifest.additionalRequirements, [
        "numpy>=1.26,<3",
        "rich>=13",
      ]);
      assert.equal(manifest.ai.kerasBackend, "torch");
      assert.match(await read(".env.example"), /OPENAI_API_KEY=\r?\n/);
      assert.match(await read(".vscode/settings.json"), /KERAS_BACKEND/);
      await fs.writeFile(
        path.join(target.projectPath, ".env.example"),
        "OPENAI_API_KEY=manual-placeholder\n",
      );
      await io.update(
        target,
        manifest,
        { ...options, templateUpdate: true },
        [],
        undefined,
        false,
      );
      assert.match(
        await read(".env.example"),
        /OPENAI_API_KEY=manual-placeholder/,
      );
      assert.equal(await read("pyproject.toml"), toml);
    }
  } finally {
    await fs.rm(parent, { recursive: true, force: true });
  }
});
test("explicit PyTorch bounds preserve manager distribution and do not silently select CPU wheels", async () => {
  const ts = await templates.loadTemplates(root);
  const t = {
    ...selection.selectTemplateLibraries(
      ts.find((t) => t.id === "minimal"),
      ["torch"],
    ),
    additionalRequirements: ["torch>=2.6,<3"],
  };
  mock.window.showQuickPick = async () => {
    throw Error("No distribution prompt for custom pins");
  };
  const selected = await ai.chooseAiOptions(t, {
    torchIndex: "https://download.pytorch.org/whl/cpu",
  });
  assert.equal(selected.ai.torchIndex, undefined);
  assert.deepEqual(
    dependencies.effectiveRuntimeDependencies({
      template: selected,
      modules: [],
    }),
    ["torch>=2.6,<3"],
  );
  const automatic = {
    ...t,
    additionalRequirements: ["torch"],
    runtimeDependencies: [
      "torch @ https://download.pytorch.org/whl/cpu/torch-2.9.0-cp311-cp311-win_amd64.whl",
    ],
  };
  assert.match(
    dependencies.effectiveRuntimeDependencies({
      template: automatic,
      modules: [],
    })[0],
    / @ /,
  );
});
test("library picker survives nested entry/import/cancel and preserves selection until final accept", async () => {
  const listeners = {};
  let p;
  let shows = 0;
  mock.ThemeIcon = class {
    constructor(id) {
      this.id = id;
    }
  };
  mock.window.createQuickPick = () => {
    p = {
      items: [],
      enabled: true,
      show() {
        shows++;
      },
      hide() {
        listeners.hide();
      },
      dispose() {
        this.disposed = true;
      },
    };
    for (const [method, event] of Object.entries({
      onDidAccept: "accept",
      onDidHide: "hide",
      onDidChangeSelection: "select",
      onDidChangeValue: "value",
      onDidTriggerButton: "button",
      onDidTriggerItemButton: "item",
    }))
      p[method] = (fn) => ((listeners[event] = fn), { dispose() {} });
    Object.defineProperty(p, "selectedItems", {
      get() {
        return this.selected || [];
      },
      set(value) {
        this.selected = value;
        queueMicrotask(() => listeners.select(value));
      },
    });
    return p;
  };
  const extra = { requirements: [] };
  const pending = picker.chooseLibraryGroups(
    "Minimal",
    ["polars"],
    undefined,
    extra,
  );
  await new Promise((r) => setImmediate(r));
  mock.window.showInputBox = async (options) => {
    assert.equal(p.disposed, undefined);
    return "requests, numpy>=1.26,<3";
  };
  await listeners.button(p.buttons[0]);
  await new Promise((r) => setImmediate(r));
  assert.equal(p.enabled, true);
  assert.equal(p.disposed, undefined);
  assert.deepEqual(extra.requirements, ["requests", "numpy>=1.26,<3"]);
  mock.window.showOpenDialog = async () => [Uri.file("/requirements.txt")];
  mock.workspace.fs.stat = async () => ({ size: 30 });
  mock.workspace.fs.readFile = async () =>
    Buffer.from('["rich>=13", "requests"]');
  mock.window.showInputBox = async (options) => {
    assert.match(options.value, /rich>=13/);
    return options.value;
  };
  await listeners.button(p.buttons[1]);
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(extra.requirements, [
    "requests",
    "numpy>=1.26,<3",
    "rich>=13",
  ]);
  mock.window.showInputBox = async () => undefined;
  await listeners.button(p.buttons[0]);
  await new Promise((r) => setImmediate(r));
  assert.equal(extra.requirements.length, 3);
  assert.ok(shows >= 4);
  listeners.accept();
  assert.deepEqual(await pending, ["polars"]);
  assert.equal(p.disposed, true);
});

test("Hatch wheel references opt in explicitly without overwriting user metadata", () => {
  const { ensureHatchDirectReferences } = require("../out/tomlDocument");
  const base =
    '[project]\ndependencies=["torch @ https://download.pytorch.org/whl/cpu/torch.whl"]\n[build-system]\nbuild-backend="hatchling.build"\n';
  const changed = ensureHatchDirectReferences(base);
  assert.match(changed, /allow-direct-references = true/);
  assert.equal(ensureHatchDirectReferences(changed), changed);
  assert.throws(
    () =>
      ensureHatchDirectReferences(
        base + "[tool.hatch.metadata]\nallow-direct-references=false\n",
      ),
    /preserved/,
  );
  const existing = ensureHatchDirectReferences(
    base + "[tool.hatch.metadata]\n# keep\n",
  );
  assert.match(existing, /# keep/);
  assert.match(existing, /allow-direct-references = true/);
});
