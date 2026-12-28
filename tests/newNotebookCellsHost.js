const vscode = require("vscode"),
  fs = require("node:fs/promises"),
  path = require("node:path"),
  assert = require("node:assert/strict");
exports.run = async () => {
  const result = path.join(
    __dirname,
    "../.runtime-tests/new-cell-host-result.json",
  );
  let serializer;
  try {
    const ext = vscode.extensions.getExtension(
      "arkadiusz-pajda.python-project-creator",
    );
    await ext.activate();
    serializer = vscode.workspace.registerNotebookSerializer(
      "jupyter-notebook",
      {
        deserializeNotebook: () => new vscode.NotebookData([]),
        serializeNotebook: () => new Uint8Array(),
      },
    );
    const cell = () =>
      new vscode.NotebookCellData(
        vscode.NotebookCellKind.Code,
        "",
        "plaintext",
      );
    const notebook = await vscode.workspace.openNotebookDocument(
      "jupyter-notebook",
      new vscode.NotebookData([cell()]),
    );
    await vscode.window.showNotebookDocument(notebook);
    const wait = async (index) => {
      const deadline = Date.now() + 10000;
      while (notebook.cellAt(index).document.languageId !== "python") {
        if (Date.now() > deadline)
          throw Error(
            "New cell remained " + notebook.cellAt(index).document.languageId,
          );
        await new Promise((r) => setTimeout(r, 50));
      }
    };
    await wait(0);
    const edit = new vscode.WorkspaceEdit();
    edit.set(notebook.uri, [vscode.NotebookEdit.insertCells(1, [cell()])]);
    await vscode.workspace.applyEdit(edit);
    assert.ok(notebook.isDirty);
    await wait(1);
    await fs.writeFile(
      result,
      JSON.stringify({
        status: "passed",
        untitled: notebook.isUntitled,
        dirty: notebook.isDirty,
        languages: notebook.getCells().map((c) => c.document.languageId),
      }),
    );
  } catch (e) {
    await fs.writeFile(
      result,
      JSON.stringify({ status: "failed", error: String(e), stack: e.stack }),
    );
    throw e;
  } finally {
    serializer?.dispose();
  }
};
