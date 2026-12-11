const vscode = require("vscode");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
exports.run = async () => {
  let picker;
  const resultPath = path.join(
    root,
    ".runtime-tests/template-picker-host-result.json",
  );
  const delay = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    const extension = vscode.extensions.getExtension(
      "arkadiusz-pajda.python-project-creator",
    );
    await extension.activate();
    const runtime = extension.extensionPath;
    const { loadTemplates } = require(
      path.join(runtime, "out/templateRepository"),
    );
    const {
      choosePreset,
      templateLibraries,
      selectTemplateLibraries,
    } = require(path.join(runtime, "out/templateSelection"));
    const { chooseLibraryGroups } = require(
      path.join(runtime, "out/libraryPicker"),
    );
    const templates = await loadTemplates(vscode.Uri.file(runtime));
    const presetChoice = choosePreset(templates, "automl");
    await delay(250);
    await vscode.commands.executeCommand(
      "workbench.action.acceptSelectedQuickOpenItem",
    );
    await delay(200);
    await vscode.commands.executeCommand(
      "workbench.action.acceptSelectedQuickOpenItem",
    );
    const preset = await presetChoice;
    assert.equal(preset.id, "automl");
    const initial = templateLibraries(preset).map((lib) => lib.id);
    let toggle;
    const pending = chooseLibraryGroups(
      preset.label,
      initial,
      (p, t) => {
        picker = p;
        toggle = t;
      },
      { requirements: [] },
    );
    const settle = async () => {
      await delay(200);
      const deadline = Date.now() + 5000;
      while (!picker.enabled) {
        if (Date.now() > deadline) throw Error("Selection echo timeout");
        await delay(50);
      }
    };
    await settle();
    assert.equal(picker.buttons.length, 4);
    assert.match(picker.buttons[0].tooltip, /additional packages/);
    assert.match(picker.buttons[1].tooltip, /Import/);
    assert.ok(!picker.items.some((i) => i.libraryId));
    assert.equal(
      picker.items.filter((i) => i.kind === vscode.QuickPickItemKind.Separator)
        .length,
      8,
    );
    for (const id of ["wrangling", "statistics", "automl", "ml"]) {
      toggle(id);
      await settle();
    }
    assert.ok(picker.selectedItems.some((i) => i.libraryId === "pycaret"));
    assert.ok(picker.selectedItems.some((i) => i.libraryId === "pandas"));
    assert.equal(
      picker.items.filter((i) => i.libraryId === "statsmodels").length,
      1,
    );
    picker.selectedItems = picker.selectedItems.filter(
      (i) => i.libraryId !== "pycaret",
    );
    await settle();
    picker.selectedItems = [
      ...picker.selectedItems,
      picker.items.find((i) => i.libraryId === "polars"),
    ];
    await settle();
    toggle("wrangling");
    await settle();
    toggle("wrangling");
    await settle();
    assert.ok(picker.selectedItems.some((i) => i.libraryId === "polars"));
    toggle("ml");
    await settle();
    picker.selectedItems = [
      ...picker.selectedItems,
      picker.items.find((i) => i.id === "group:ml"),
    ];
    await settle();
    toggle("ml");
    await settle();
    assert.ok(picker.selectedItems.some((i) => i.libraryId === "xgboost"));
    picker.selectedItems = picker.selectedItems.filter(
      (i) => i.libraryId !== "xgboost",
    );
    await settle();
    assert.ok(!picker.selectedItems.some((i) => i.id === "group:ml"));
    const summary = picker.items.find((i) => i.id === "group:ml").detail;
    assert.ok(summary.includes("scikit-learn"));
    assert.ok(!summary.includes("XGBoost"));
    assert.match(
      picker.items.find((i) => i.id === "group:automl").detail,
      /^0\/\d+$/,
    );
    assert.match(picker.items.find((i) => i.id === "group:ml").detail, /3\/4/);
    assert.ok(!picker.selectedItems.some((i) => i.libraryId === "pycaret"));
    await vscode.commands.executeCommand(
      "workbench.action.acceptSelectedQuickOpenItem",
    );
    const ids = await pending;
    assert.ok(ids.includes("polars"));
    assert.ok(!ids.includes("pycaret"));
    assert.ok(!ids.includes("xgboost"));
    const selected = selectTemplateLibraries(preset, ids);
    assert.ok(selected.runtimeDependencies.includes("polars"));
    const cancelled = chooseLibraryGroups("Minimal", [], (p) => (picker = p));
    await settle();
    assert.equal(picker.selectedItems.length, 0);
    picker.hide();
    assert.equal(await cancelled, undefined);
    const cancelledPreset = choosePreset(templates, "minimal");
    await delay(200);
    await vscode.commands.executeCommand("workbench.action.closeQuickOpen");
    assert.equal(await cancelledPreset, undefined);
    const commands = await vscode.commands.getCommands(true);
    assert.ok(commands.includes("pythonProjectCreator.configureTemplate"));
    await fs.writeFile(
      resultPath,
      JSON.stringify(
        {
          status: "passed",
          vscode: vscode.version,
          checks: [
            "separate preset stage",
            "AutoML default selection in subsequent package groups",
            "Polars across preset boundaries",
            "one statsmodels row",
            "deselect/collapse/re-expand",
            "collapsed group selects its hidden libraries",
            "partial group state",
            "accept",
            "empty selection",
            "cancel at both stages",
            "registered transition command",
          ],
        },
        null,
        2,
      ),
    );
  } catch (error) {
    picker?.hide();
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
