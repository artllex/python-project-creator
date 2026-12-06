const vscode = require("vscode");
const fs = require("node:fs/promises");
const path = require("node:path");
exports.run = async () => {
  const result = path.resolve(
    __dirname,
    "../.runtime-tests/env-trust-host-result.json",
  );
  const initial = vscode.workspace.isTrusted;
  await fs.writeFile(
    result,
    JSON.stringify({ status: "waiting", initialTrusted: initial }),
  );
  if (!initial) {
    const granted = new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(Error("Trust grant timed out")),
        180000,
      );
      const listener = vscode.workspace.onDidGrantWorkspaceTrust(() => {
        clearTimeout(timeout);
        listener.dispose();
        resolve();
      });
    });
    await vscode.commands.executeCommand("workbench.trust.manage");
    await granted;
  }
  await new Promise((resolve, reject) => {
    let subscription;
    const timeout = setTimeout(() => {
      subscription?.dispose();
      reject(Error("Extension registry not ready"));
    }, 20000);
    const check = () => {
      if (
        vscode.extensions.getExtension("ms-python.python") &&
        vscode.extensions.getExtension("ms-python.vscode-python-envs")
      ) {
        clearTimeout(timeout);
        subscription?.dispose();
        resolve();
      }
    };
    subscription = vscode.extensions.onDidChange(check);
    check();
  });
  const extension = vscode.extensions.getExtension(
    "arkadiusz-pajda.python-project-creator",
  );
  await extension.activate();
  const envs = await vscode.extensions
    .getExtension("ms-python.vscode-python-envs")
    .activate();
  await new Promise((resolve) => setTimeout(resolve, 8000));
  const env = await envs.getEnvironment(
    vscode.workspace.workspaceFolders[0].uri,
  );
  if (!env) throw Error("No assigned environment after trust");
  if (!env.execInfo.run.executable.toLowerCase().includes(".venv"))
    throw Error("Global interpreter selected instead of project environment");
  await new Promise((resolve) => setTimeout(resolve, 3000));
  await fs.writeFile(
    result,
    JSON.stringify({
      status: "passed",
      initialTrusted: initial,
      trusted: vscode.workspace.isTrusted,
      interpreter: env.execInfo.run.executable,
    }),
  );
};
