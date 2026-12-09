const vscode = require("vscode");
const fs = require("node:fs/promises");
const path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname, "..", ".runtime-tests", "ms15-project");
const resultPath = path.resolve(root, "..", "ms15-host-result.json");
const fence = "```";
exports.run = async () => {
  const checks = [];
  const timings = {};
  try {
    await vscode.extensions
      .getExtension("arkadiusz-pajda.python-project-creator")
      .activate();
    const config = vscode.workspace.getConfiguration();
    await config.update(
      "[markdown]",
      {
        "editor.defaultFormatter": "arkadiusz-pajda.python-project-creator",
        "editor.formatOnSave": true,
      },
      vscode.ConfigurationTarget.Workspace,
    );
    await config.update(
      "[quarto]",
      {
        "editor.defaultFormatter": "arkadiusz-pajda.python-project-creator",
        "editor.formatOnSave": true,
      },
      vscode.ConfigurationTarget.Workspace,
    );
    await config.update(
      "pythonProjectCreator.embeddedFormatting.rExecutable",
      process.env.PPC_MS15_RSCRIPT || "Rscript",
      vscode.ConfigurationTarget.Workspace,
    );
    const code = [
      "# Test",
      "",
      "  Text    here.",
      "",
      fence + "python",
      'print("hello"    )',
      fence,
      "",
      "> " + fence + "python",
      '> print("quoted"    )',
      "> " + fence,
      "",
      "- Example",
      "",
      "  " + fence + "python",
      '  print("listed"    )',
      "  " + fence,
      "",
      fence + "js",
      'const x={a:"hello",b:[2,3]};',
      fence,
      "",
      fence + "sql",
      "select a,b from users where a=1",
      fence,
      "",
      fence + "r",
      "x<-c(1,2,3)",
      fence,
      "",
      fence + "julia",
      "x=[1,2,3]",
      fence,
      "",
      fence + "python",
      "if:",
      fence,
      "",
      fence + "python",
      'print("after"    )',
      fence,
      "",
      fence + "unknown",
      " KEEP    ME ",
      fence,
      "",
    ].join("\n");
    const uri = vscode.Uri.file(path.join(root, "example.md"));
    await fs.writeFile(uri.fsPath, code);
    const document = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(document);
    const format = async (doc) => {
      const edits = await vscode.commands.executeCommand(
        "vscode.executeFormatDocumentProvider",
        doc.uri,
        { tabSize: 2, insertSpaces: true },
      );
      assert.ok(edits?.length, "PPC returns document edits");
      const edit = new vscode.WorkspaceEdit();
      edit.set(doc.uri, edits);
      assert.equal(await vscode.workspace.applyEdit(edit), true);
    };
    const firstStarted = Date.now();
    await format(document);
    timings.firstFormatMs = Date.now() - firstStarted;
    const formatted = document.getText();
    assert.ok(formatted.includes("print('hello')"), formatted);
    assert.ok(formatted.includes("> print('quoted')"), formatted);
    assert.ok(formatted.includes("  print('listed')"), formatted);
    assert.ok(
      formatted.includes("const x = { a: 'hello', b: [2, 3] };"),
      formatted,
    );
    assert.ok(formatted.includes("a = 1"), formatted);
    assert.ok(formatted.includes("x <- c(1, 2, 3)"), formatted);
    assert.ok(formatted.includes("[1, 2, 3]"), formatted);
    assert.ok(formatted.includes("print('after')"), formatted);
    assert.ok(formatted.includes("if:\n"), formatted);
    assert.ok(formatted.includes(" KEEP    ME \n"), formatted);
    checks.push(
      "Python/JS/SQL/R/Julia adapters; project quote configuration; lists and quotes; bad/unknown blocks preserved",
    );
    await vscode.commands.executeCommand("undo");
    assert.equal(document.getText(), code, "one undo restores source");
    await vscode.commands.executeCommand("redo");
    assert.equal(document.getText(), formatted);
    checks.push("single undo and redo");
    assert.equal(await document.save(), true);
    assert.equal(document.getText(), formatted, "save is idempotent");
    checks.push("idempotent Ctrl+S save participant");
    // A genuine dirty save, not just an explicit format command.
    const range = new vscode.Range(
      document.positionAt(0),
      document.positionAt(document.getText().length),
    );
    const reset = new vscode.WorkspaceEdit();
    reset.replace(document.uri, range, code);
    await vscode.workspace.applyEdit(reset);
    assert.ok(document.isDirty);
    const saveStarted = Date.now();
    await document.save();
    timings.warmSaveMs = Date.now() - saveStarted;
    assert.equal(
      document.getText(),
      formatted,
      "dirty save formats through the selected provider",
    );
    checks.push("dirty save performs formatting");
    await vscode.commands.executeCommand("undo");
    assert.equal(
      document.getText(),
      code,
      "undo after dirty save restores unformatted source",
    );
    await vscode.commands.executeCommand("redo");
    assert.equal(document.getText(), formatted);
    checks.push("undo/redo after dirty save");
    const quarto = `---\ntitle: Test\n---\n\n${fence}{python label="demo"}\n#| echo: false\nprint("quarto"    )\n${fence}\n`;
    const qUri = vscode.Uri.file(path.join(root, "report.qmd"));
    await fs.writeFile(qUri.fsPath, quarto);
    const qdoc = await vscode.workspace.openTextDocument(qUri);
    await vscode.languages.setTextDocumentLanguage(qdoc, "quarto");
    await vscode.window.showTextDocument(qdoc);
    await format(qdoc);
    assert.equal(
      qdoc.getText(),
      quarto.replace('print("quarto"    )', "print('quarto')"),
    );
    checks.push("Quarto attributes, options and frontmatter preserved");
    await fs.writeFile(
      resultPath,
      JSON.stringify(
        {
          status: "passed",
          timings,
          vscode: vscode.version,
          extensionPath: vscode.extensions.getExtension(
            "arkadiusz-pajda.python-project-creator",
          ).extensionPath,
          checks,
        },
        null,
        2,
      ),
    );
  } catch (error) {
    await fs.writeFile(
      resultPath,
      JSON.stringify(
        { status: "failed", checks, error: String(error) },
        null,
        2,
      ),
    );
    throw error;
  }
};
