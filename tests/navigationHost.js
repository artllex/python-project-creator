const vscode = require("vscode"),
  assert = require("node:assert/strict"),
  fs = require("node:fs/promises"),
  path = require("node:path");
exports.run = async () => {
  const root = path.resolve(__dirname, ".."),
    result = path.join(root, ".runtime-tests/navigation-host-result.json");
  const delay = (ms) => new Promise((r) => setTimeout(r, ms));
  let picker,
    visits = 0;
  try {
    const ext = vscode.extensions.getExtension(
      "arkadiusz-pajda.python-project-creator",
    );
    await ext.activate();
    const nav = require(path.join(ext.extensionPath, "out/wizardNavigation"));
    const { chooseLibraryGroups } = require(
      path.join(ext.extensionPath, "out/libraryPicker"),
    );
    const commands = await vscode.commands.getCommands(true);
    const back = commands.find((c) => c === "workbench.action.quickInputBack");
    assert.ok(back, commands.filter((c) => /quick.*back/i.test(c)).join(","));
    const extra = { requirements: ["requests"] };
    const flow = nav.withNavigation(async () => {
      visits++;
      const choice = await nav.quickPick(
        [{ label: "Minimal", id: "minimal" }],
        { title: "Navigation host: preset" },
      );
      if (!choice) return;
      return chooseLibraryGroups(
        "Minimal",
        ["polars"],
        (p) => (picker = p),
        extra,
      );
    });
    await delay(350);
    await vscode.commands.executeCommand(
      "workbench.action.acceptSelectedQuickOpenItem",
    );
    const settle = async () => {
      const deadline = Date.now() + 5000;
      while (!picker?.enabled) {
        if (Date.now() > deadline)
          throw Error("Library picker did not become ready");
        await delay(60);
      }
      await delay(200);
    };
    await settle();
    assert.ok(picker.buttons.includes(vscode.QuickInputButtons.Back));
    assert.ok(picker.buttons.some((b) => b.tooltip?.startsWith("Select all")));
    assert.ok(
      picker.buttons.some((b) => b.tooltip?.startsWith("Deselect all")),
    );
    extra.requirements.push("httpx");
    await vscode.commands.executeCommand(back);
    await delay(350);
    assert.equal(visits, 2);
    picker = undefined;
    await vscode.commands.executeCommand(
      "workbench.action.acceptSelectedQuickOpenItem",
    );
    await settle();
    assert.deepEqual(extra.requirements, ["requests", "httpx"]);
    await vscode.commands.executeCommand(
      "workbench.action.acceptSelectedQuickOpenItem",
    );
    assert.deepEqual(await flow, ["polars"]);
    let passes = 0;
    const capabilities = nav.withNavigation(async () => {
      passes++;
      const caps = await nav.quickPick(
        [
          { label: "Data access", kind: vscode.QuickPickItemKind.Separator },
          { label: "SQLAlchemy", module: { id: "sqlalchemy" }, picked: true },
          { label: "Excel", module: { id: "excel-openpyxl" }, picked: true },
        ],
        { title: "Step 4: capabilities regression", canPickMany: true },
      );
      if (!caps) return;
      const next = await nav.quickPick([{ label: "Continue" }], {
        title: "Step 5: provider regression",
      });
      if (!next) return;
      return caps.map((item) => item.module.id);
    });
    await delay(350);
    await vscode.commands.executeCommand(
      "workbench.action.acceptSelectedQuickOpenItem",
    );
    await delay(350);
    await vscode.commands.executeCommand(back);
    await delay(350);
    assert.equal(passes, 2);
    await vscode.commands.executeCommand(
      "workbench.action.acceptSelectedQuickOpenItem",
    );
    await delay(350);
    await vscode.commands.executeCommand(
      "workbench.action.acceptSelectedQuickOpenItem",
    );
    assert.deepEqual(await capabilities, ["sqlalchemy", "excel-openpyxl"]);
    picker = undefined;
    const search = chooseLibraryGroups(
      "Minimal",
      ["numpy", "pandas"],
      (p) => (picker = p),
    );
    await settle();
    assert.ok(!picker.items.some((item) => item.libraryId));
    picker.value = "numpy";
    await delay(200);
    await settle();
    assert.ok(
      picker.items.some((item) => item.libraryId === "numpy"),
      "NumPy must be present while group was initially collapsed",
    );
    assert.ok(
      picker.selectedItems.some((item) => item.libraryId === "pandas"),
      "Unmatched selection must be retained during filtering",
    );
    picker.selectedItems = picker.selectedItems.filter(
      (item) => item.libraryId !== "numpy",
    );
    await delay(250);
    await settle();
    picker.value = "";
    await delay(250);
    await settle();
    assert.ok(
      !picker.items.some((item) => item.libraryId),
      "Clear search must restore collapsed state",
    );
    await vscode.commands.executeCommand(
      "workbench.action.acceptSelectedQuickOpenItem",
    );
    assert.deepEqual(await search, ["pandas"]);
    picker = undefined;
    let expand;
    const summary = chooseLibraryGroups("Custom", [], (p, t) => {
      picker = p;
      expand = t;
    });
    await settle();
    expand("generative-ai");
    await settle();
    for (let i = 0; i < 4; i++) {
      const before = picker.items;
      picker.selectedItems = [
        picker.items.find((item) => item.libraryId === "transformers"),
      ];
      await settle();
      assert.notEqual(
        picker.items,
        before,
        "Leaf edits must republish UI rows",
      );
      let group = picker.items.find((item) => item.groupId === "generative-ai");
      assert.equal(group.detail.trim(), "1/6 · Transformers");
      assert.equal(group.description, undefined);
      picker.selectedItems = [];
      await settle();
      group = picker.items.find((item) => item.groupId === "generative-ai");
      assert.equal(group.detail.trim(), "0/6");
      assert.equal(group.description, undefined);
      assert.equal(picker.enabled, true);
    }
    await vscode.commands.executeCommand(
      "workbench.action.acceptSelectedQuickOpenItem",
    );
    assert.deepEqual(await summary, []);
    let expandMl;
    const groupedMl = nav.withNavigation(() =>
      chooseLibraryGroups("ML hierarchy", ["scikit-learn"], (p, t) => {
        picker = p;
        expandMl = t;
      }),
    );
    await delay(350);
    await settle();
    assert.ok(!picker.items.some((item) => item.groupId === "automl"));
    expandMl("machine-learning");
    await settle();
    assert.deepEqual(
      picker.items
        .filter((item) => ["ml", "ml-tools", "automl"].includes(item.groupId))
        .map((item) => item.groupId),
      ["ml", "ml-tools", "automl"],
    );
    expandMl("automl");
    await settle();
    picker.selectedItems = [
      ...picker.selectedItems,
      picker.items.find((item) => item.libraryId === "h2o"),
    ];
    await settle();
    await delay(200);
    assert.match(
      picker.items.find((item) => item.groupId === "machine-learning").detail,
      /H2O/,
    );
    await vscode.commands.executeCommand(
      "workbench.action.acceptSelectedQuickOpenItem",
    );
    assert.deepEqual((await groupedMl).sort(), ["scikit-learn", "h2o"].sort());
    let expandStats;
    const statsFlow = nav.withNavigation(() =>
      chooseLibraryGroups("Statistics", ["statsmodels", "pymc"], (p, t) => {
        picker = p;
        expandStats = t;
      }),
    );
    await delay(350);
    await settle();
    expandStats("statistical-methods");
    await settle();
    const statsGroups = [
      "statistics",
      "econometrics",
      "bayesian",
      "optimisation",
      "survival",
    ];
    assert.deepEqual(
      picker.items
        .filter((item) => statsGroups.includes(item.groupId))
        .map((item) => item.groupId),
      statsGroups,
    );
    expandStats("bayesian");
    await settle();
    picker.selectedItems = [
      ...picker.selectedItems,
      picker.items.find((item) => item.libraryId === "cmdstanpy"),
    ];
    await settle();
    await delay(200);
    await vscode.commands.executeCommand(
      "workbench.action.acceptSelectedQuickOpenItem",
    );
    assert.ok((await statsFlow).includes("cmdstanpy"));
    const templates = await require(
      path.join(ext.extensionPath, "out/templateRepository"),
    ).loadTemplates(vscode.Uri.file(ext.extensionPath));
    const { choosePreset } = require(
      path.join(ext.extensionPath, "out/templateSelection"),
    );
    for (const [family, variant, id] of [
      ["bayesian-marketing", "bayesian", "bayesian"],
      ["automl", "h2o", "automl"],
      ["llm-application", "langgraph", "llm-application"],
    ]) {
      let saved;
      const preferred = {
        state: { lastFamily: family, variants: { [family]: variant } },
        save: async (f, v) => {
          saved = [f, v];
        },
      };
      const pending = choosePreset(templates, undefined, false, preferred);
      await delay(350);
      await vscode.commands.executeCommand(
        "workbench.action.acceptSelectedQuickOpenItem",
      );
      if (family !== "data-science") {
        await delay(250);
        await vscode.commands.executeCommand(
          "workbench.action.acceptSelectedQuickOpenItem",
        );
      }
      const selected = await pending;
      assert.equal(selected.id, id);
      assert.equal(selected.presetVariantId, variant);
      assert.deepEqual(saved, [family, variant]);
      if (variant === "bayesian")
        assert.ok(!selected.runtimeDependencies.includes("pymc-marketing"));
      if (variant === "h2o")
        assert.ok(
          !selected.runtimeDependencies.some((req) =>
            req.startsWith("pycaret"),
          ),
        );
      if (variant === "langgraph") {
        assert.ok(selected.defaultModules.includes("ai-langgraph"));
        assert.ok(!selected.defaultModules.includes("ai-langchain"));
      }
    }
    const mlPref = {
      state: {
        lastFamily: "machine-learning",
        variants: { "machine-learning": "models:scikit-learn,xgboost" },
      },
    };
    const mlChoice = choosePreset(templates, undefined, false, mlPref);
    await delay(350);
    await vscode.commands.executeCommand(
      "workbench.action.acceptSelectedQuickOpenItem",
    );
    const ml = await mlChoice;
    assert.equal(ml.presetVariantId, "models:scikit-learn,xgboost");
    assert.ok(ml.runtimeDependencies.includes("xgboost"));
    assert.ok(!ml.runtimeDependencies.includes("catboost"));
    for (const family of ["data-science", "econometrics"]) {
      const direct = choosePreset(templates, family);
      await delay(350);
      await vscode.commands.executeCommand(
        "workbench.action.acceptSelectedQuickOpenItem",
      );
      const selected = await direct;
      assert.equal(selected.id, family);
      assert.equal(selected.presetVariantId, undefined);
    }
    const { PresetStore } = require(
      path.join(ext.extensionPath, "out/presetStore"),
    );
    const { pickProjectSetup } = require(
      path.join(ext.extensionPath, "out/projectSetupPreview"),
    );
    const memoryData = new Map();
    const memoryContext = {
      globalState: {
        get: (key, fallback) => memoryData.get(key) ?? fallback,
        update: async (key, value) =>
          memoryData.set(key, structuredClone(value)),
      },
    };
    const minimal = templates.find((template) => template.id === "minimal");
    let memoryStore = new PresetStore(memoryContext);
    await memoryStore.rememberSteps(minimal, {
      setup: ["format"],
      "python-version": "3.12",
    });
    const setupFlow = nav.withNavigation(async () => {
      nav.setChoiceMemory(
        memoryStore.scope(minimal),
        memoryStore.read(minimal).steps,
        (values) => memoryStore.rememberSteps(minimal, values),
      );
      return pickProjectSetup((p) => (picker = p), false, {
        presetOnly: true,
        suggestedName: "fresh-project",
        validate: (value) => (value ? undefined : "Name required"),
      });
    });
    await delay(350);
    await settle();
    assert.equal(picker.value, "fresh-project");
    assert.match(picker.title, /Save preset/);
    assert.ok(picker.items.every((item) => item.alwaysShow));
    assert.ok(!picker.selectedItems.some((item) => item.id === "packages"));
    await vscode.commands.executeCommand(
      "workbench.action.acceptSelectedQuickOpenItem",
    );
    assert.ok((await setupFlow).has("name:fresh-project"));
    memoryStore = new PresetStore(memoryContext);
    assert.deepEqual(memoryStore.read(minimal).steps["on-save"], ["format"]);
    assert.ok(
      !JSON.stringify(memoryStore.read(minimal)).includes("fresh-project"),
    );
    const { chooseLocalConfiguration } = require(
      path.join(ext.extensionPath, "out/localEnvironmentWizard"),
    );
    const localModules = await require(
      path.join(ext.extensionPath, "out/moduleRepository"),
    ).loadModules(vscode.Uri.file(ext.extensionPath));
    const combined = nav.withNavigation(() =>
      chooseLocalConfiguration(
        "uv",
        "3.12",
        localModules,
        [],
        undefined,
        false,
        (p) => (picker = p),
      ),
    );
    await delay(450);
    assert.equal(picker.value, "");
    assert.match(picker.title, /Package management/);
    assert.equal(picker.sortByLabel, false);
    assert.ok(
      !picker.items.some(
        (item) =>
          item.id === "jupyter" ||
          item.id === "pyspark-local" ||
          item.id === "spark-connect",
      ),
    );
    assert.ok(picker.items.every((item) => item.alwaysShow));
    picker.selectedItems = [
      picker.items.find((item) => item.id === "manager:poetry"),
    ];
    await delay(250);
    await vscode.commands.executeCommand(
      "workbench.action.acceptSelectedQuickOpenItem",
    );
    const localResult = await combined;
    assert.equal(localResult.projectManager, "poetry");
    assert.deepEqual(localResult.infrastructure, []);
    const combinedSetup = nav.withNavigation(() =>
      pickProjectSetup(
        (p) => {
          picker = p;
        },
        false,
        {
          step: 7,
          suggestedName: "combined-test",
          validate: () => undefined,
          development: localModules.filter(
            (module) => module.category === "development",
          ),
          developmentDefaults: ["ruff", "pytest"],
        },
      ),
    );
    await delay(350);
    await settle();
    assert.match(picker.title, /Step 7: Development and project setup/);
    assert.deepEqual(
      picker.items
        .filter((item) =>
          [
            "quality",
            "automation",
            "distribution",
            "onSave",
            "installation",
            "editor",
          ].includes(item.id),
        )
        .map((item) => item.id),
      ["quality", "automation", "distribution", "installation", "editor"],
    );
    assert.ok(!picker.items.some((item) => item.id === "dev:ruff"));
    await vscode.commands.executeCommand(
      "workbench.action.acceptSelectedQuickOpenItem",
    );
    const combinedSelection = await combinedSetup;
    assert.ok(combinedSelection.has("dev:ruff"));
    assert.ok(combinedSelection.has("format"));
    await fs.writeFile(
      result,
      JSON.stringify(
        {
          status: "passed",
          vscode: vscode.version,
          checks: [
            "native preset memory restores setup without reusing project name",
            "native Back command",
            "ML accepts directly and restores remembered model preferences",
            "Data Analysis and statistics accept directly",
            "native intermediate variant step restores Bayesian, H2O and LangGraph preferences",
            "repeated Transformers toggles republish summary/counter without locking",
            "empty groups retain the count line for constant height",
            "search finds NumPy in collapsed group and preserves pandas selection",
            "clearing search restores collapsed groups",
            "Step 4 -> next -> Step 4 preserves actual checked capabilities",
            "preset-library-preset-library traversal",
            "preserved library and custom requirements",
            "bulk toolbar controls present",
            "accept without writing project files",
          ],
        },
        null,
        2,
      ),
    );
  } catch (error) {
    picker?.hide();
    await fs.writeFile(
      result,
      JSON.stringify(
        { status: "failed", error: String(error), stack: error.stack },
        null,
        2,
      ),
    );
    throw error;
  }
};
