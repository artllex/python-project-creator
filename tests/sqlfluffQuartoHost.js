const vscode = require("vscode");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const assert = require("node:assert/strict");
const root = process.env.PPC_SQLFLUFF_TEST_ROOT;
const baseline = process.env.PPC_SQLFLUFF_TEST_MODE === "baseline";
const resultFile = path.join(root, "result.json");
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const events = async () => {
  try {
    return (await fs.readFile(path.join(root, "proxy.events.jsonl"), "utf8"))
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
};
const until = async (check, label, timeout = 12000) => {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const result = await check();
    if (result) return result;
    await pause(40);
  }
  throw Error("Timeout: " + label);
};
exports.run = async () => {
  const checks = [];
  const observedVirtualDocs = [];
  const observer = vscode.workspace.onDidOpenTextDocument((doc) => {
    if (doc.fileName.includes(".vdoc.")) observedVirtualDocs.push(doc.fileName);
  });
  try {
    await vscode.extensions.getExtension("sqlfluff.vscode-sqlfluff").activate();
    await vscode.extensions.getExtension("quarto.quarto").activate();
    await until(
      async () =>
        (await events()).some(
          (e) => e.event === "finish" && e.args.includes("--version"),
        ),
      "SQLFluff CLI version",
    );
    // Let the extension consume the CLI version before the first lint.
    await pause(200);
    const temporary = await fs.mkdtemp(
      path.join(os.tmpdir(), "ppc-quarto-sql-"),
    );
    const race = path.join(
      temporary,
      ".vdoc.00000000-0000-4000-8000-000000000001.sql",
    );
    await fs.writeFile(race, "SELECT 1;\n");
    const raceDoc = await vscode.workspace.openTextDocument(
      vscode.Uri.file(race),
    );
    await until(
      async () =>
        (await events()).find(
          (e) =>
            e.event === "start" &&
            e.args.includes("lint") &&
            e.target.endsWith("000000000001.sql"),
        ),
      "queued virtual lint",
    );
    await fs.unlink(race);
    await fs.writeFile(path.join(root, "release-race"), "release");
    const raced = await until(
      async () =>
        (await events()).find(
          (e) =>
            e.event === "finish" &&
            e.args.includes("lint") &&
            e.target.endsWith("000000000001.sql"),
        ),
      "virtual lint completion",
    );
    assert.equal(
      raced.missingPath,
      baseline,
      "baseline reproduces missing file; fixed version does not",
    );
    assert.equal(raced.stdin, !baseline);
    if (!baseline) assert.equal(raced.code, 0);
    await vscode.languages.setTextDocumentLanguage(raceDoc, "plaintext");
    checks.push(
      baseline
        ? "original extension reproduces deleted .vdoc path error"
        : "deleted virtual file linted successfully from stdin",
    );

    // Actual Quarto creates and removes its own virtual documents for hover.
    const qUri = vscode.Uri.file(path.join(root, "example.qmd"));
    await fs.writeFile(
      qUri.fsPath,
      "---\ntitle: SQL test\n---\n\n```{sql}\nSELECT 1;\n```\n",
    );
    const qDoc = await vscode.workspace.openTextDocument(qUri);
    assert.equal(qDoc.languageId, "quarto");
    const qEditor = await vscode.window.showTextDocument(qDoc);
    qEditor.selection = new vscode.Selection(5, 3, 5, 3);
    const before = (await events()).length;
    const openedBefore = observedVirtualDocs.length;
    for (let n = 0; n < 3; n++) {
      await vscode.commands.executeCommand(
        "vscode.executeHoverProvider",
        qUri,
        new vscode.Position(5, 3),
      );
      await pause(100);
    }
    await until(
      () => observedVirtualDocs.length > openedBefore,
      "real Quarto virtual document",
      15000,
    );
    await pause(1800);
    const quartoEvents = (await events())
      .slice(before)
      .filter(
        (e) =>
          e.event === "finish" &&
          e.args.includes("lint") &&
          e.target.includes(".vdoc."),
      );
    if (!baseline)
      assert.ok(
        quartoEvents.every((e) => !e.missingPath),
        JSON.stringify(quartoEvents),
      );
    checks.push("real Quarto {sql} hover and language features activated");

    const normalUri = vscode.Uri.file(path.join(root, "normal.sql"));
    await fs.writeFile(normalUri.fsPath, "select a,b from users where a=1\n");
    const normal = await vscode.workspace.openTextDocument(normalUri);
    await vscode.window.showTextDocument(normal);
    await until(
      () =>
        vscode.languages
          .getDiagnostics(normalUri)
          .some((d) => d.source?.toLowerCase().includes("sqlfluff")),
      "normal SQL diagnostics",
    );
    const edits = await vscode.commands.executeCommand(
      "vscode.executeFormatDocumentProvider",
      normalUri,
      { tabSize: 4, insertSpaces: true },
    );
    assert.ok(edits?.length, "normal SQL formatter still returns edits");
    const edit = new vscode.WorkspaceEdit();
    edit.set(normalUri, edits);
    await vscode.workspace.applyEdit(edit);
    assert.ok(normal.getText().includes("a = 1"));
    checks.push("normal .sql diagnostics and formatting still work");
    // Saved normal files keep file-based linting in onSave mode.
    await vscode.workspace
      .getConfiguration()
      .update(
        "sqlfluff.linter.run",
        "onSave",
        vscode.ConfigurationTarget.Workspace,
      );
    const saveStart = (await events()).length;
    await normal.save();
    const saved = await until(
      async () =>
        (await events())
          .slice(saveStart)
          .find(
            (e) =>
              e.event === "finish" &&
              e.args.includes("lint") &&
              e.target.endsWith("normal.sql") &&
              !e.stdin,
          ),
      "onSave normal lint",
    );
    assert.equal(saved.stdin, false);
    assert.equal(saved.missingPath, false);
    checks.push("onSave behavior for regular SQL files preserved");
    observer.dispose();
    await fs.writeFile(
      resultFile,
      JSON.stringify(
        {
          status: "passed",
          mode: baseline ? "baseline" : "patched",
          vscode: vscode.version,
          checks,
          race: raced,
          quartoEvents,
        },
        null,
        2,
      ),
    );
  } catch (error) {
    await fs.writeFile(
      resultFile,
      JSON.stringify(
        {
          status: "failed",
          checks,
          error: String(error),
          events: await events(),
        },
        null,
        2,
      ),
    );
    throw error;
  }
};
