const vscode = require("vscode");
const fs = require("node:fs/promises");
const path = require("node:path");
const assert = require("node:assert/strict");
exports.run = async () => {
  const root = path.resolve(__dirname, "..");
  const result = path.join(root, ".runtime-tests/env-real-host-result.json");
  try {
    const folder = vscode.workspace.workspaceFolders[0];
    assert.ok(vscode.workspace.isTrusted);
    const ppc = vscode.extensions.getExtension(
      "arkadiusz-pajda.python-project-creator",
    );
    await ppc.activate();
    const modern = vscode.extensions.getExtension(
      "ms-python.vscode-python-envs",
    );
    const api = await modern.activate();
    const legacy = await vscode.extensions
      .getExtension("ms-python.python")
      .activate();
    let legacyWrites = 0;
    const previous = legacy.environments.updateActiveEnvironmentPath;
    legacy.environments.updateActiveEnvironmentPath = async (...args) => {
      legacyWrites++;
      return previous(...args);
    };
    try {
      await vscode.commands.executeCommand(
        "pythonProjectCreator.useProjectInterpreter",
      );
      const selected = await api.getEnvironment(folder.uri);
      assert.ok(selected);
      assert.ok(
        selected.execInfo.run.executable.toLowerCase().includes(".venv"),
      );

      assert.equal(legacyWrites, 0);
      await fs.writeFile(
        result,
        JSON.stringify(
          {
            status: "passed",
            vscode: vscode.version,
            environment: selected.execInfo.run.executable,
            legacyWrites,
          },
          null,
          2,
        ),
      );
    } finally {
      legacy.environments.updateActiveEnvironmentPath = previous;
    }
  } catch (error) {
    await fs.writeFile(
      result,
      JSON.stringify({
        status: "failed",
        error: String(error),
        stack: error.stack,
      }),
    );
    throw error;
  }
};
