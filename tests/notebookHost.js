const vscode = require("vscode");
const fs = require("node:fs/promises");
const path = require("node:path");
exports.run = async () => {
  const resultPath = path.join(
    __dirname,
    "../.runtime-tests/notebook-auto-result.json",
  );
  try {
    const extension = vscode.extensions.getExtension(
      "arkadiusz-pajda.python-project-creator",
    );
    await extension.activate();
    const notebook = await vscode.workspace.openNotebookDocument(
      vscode.Uri.file(
        path.join(
          __dirname,
          "../.runtime-tests/notebook-auto-project/test.ipynb",
        ),
      ),
    );
    await vscode.window.showNotebookDocument(notebook);
    const jupyter = await vscode.extensions
      .getExtension("ms-toolsai.jupyter")
      .activate();
    let environment;
    const deadline = Date.now() + 90000;
    while (Date.now() < deadline) {
      environment = jupyter.getPythonEnvironment?.(notebook.uri);
      if (
        environment &&
        notebook
          .getCells()
          .every((cell) => cell.document.languageId === "python")
      )
        break;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    if (
      !notebook
        .getCells()
        .every((cell) => cell.document.languageId === "python")
    )
      throw Error("Notebook code cells were not assigned Python");
    if (!environment)
      throw Error("No Jupyter Python environment selected automatically");
    const executable = environment.path ?? environment.uri?.fsPath;
    if (!executable?.toLowerCase().includes("notebook-auto-project"))
      throw Error("Wrong environment: " + JSON.stringify(environment));
    await fs.writeFile(
      resultPath,
      JSON.stringify(
        {
          status: "passed",
          executable,
          languages: notebook
            .getCells()
            .map((cell) => cell.document.languageId),
          jupyter:
            vscode.extensions.getExtension("ms-toolsai.jupyter").packageJSON
              .version,
        },
        null,
        2,
      ),
    );
  } catch (error) {
    await fs.writeFile(
      resultPath,
      JSON.stringify({ status: "failed", error: String(error) }, null, 2),
    );
    throw error;
  }
};
