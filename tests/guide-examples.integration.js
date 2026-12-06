const fs = require("node:fs/promises"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { createVscodeMock, withVscode, Uri } = require("./helpers/vscode.cjs");
const { createProjectTarget, runTarget, projectPath, environmentPython } =
  withVscode(createVscodeMock(), () => ({
    ...require("../out/platform"),
    ...require("../out/tooling"),
  }));
const { renderGuide } = require("../out/guideContent");
const root = path.resolve(__dirname, ".."),
  results = [],
  lines = [];
const output = {
  append: (x) => lines.push(x),
  appendLine: (x) => lines.push(x),
};
const token = {
  isCancellationRequested: false,
  onCancellationRequested: () => ({ dispose() {} }),
};
(async () => {
  for (const platform of ["windows", "wsl"])
    for (const template of [
      "data-science",
      "machine-learning",
      "bayesian-marketing",
      "package",
    ]) {
      const record = JSON.parse(
        await fs.readFile(
          path.join(
            root,
            ".runtime-tests",
            `template-${template}-${platform === "wsl" ? "wsl-" : ""}uv-uv-result.json`,
          ),
          "utf8",
        ),
      );
      const base = record.base,
        target = createProjectTarget(Uri.file(base)),
        python = environmentPython(target, "uv");
      const run = (args) =>
        runTarget(target, python, args, output, token, projectPath(target));
      if (template === "package") {
        await run(["-m", "build"]);
        await run(["-m", "twine", "check", "dist/*"]);
      } else {
        const manifest = JSON.parse(
          await fs.readFile(
            path.join(base, ".python-project-creator.json"),
            "utf8",
          ),
        );
        const guide = renderGuide("template-" + template, {
          projectName: manifest.projectName,
          packageName: manifest.packageName,
          pythonVersion: manifest.pythonRequested,
          projectManager: "uv",
          pythonProvider: "uv",
        });
        const match = /```python\r?\n([\s\S]*?)```/.exec(guide);
        assert.ok(match, "Current guide has a runnable Python example");
        if (template === "data-science")
          await fs.writeFile(
            path.join(base, "data/raw/example.csv"),
            "amount\n1\n2\n3\n",
          );
        await fs.writeFile(
          path.join(base, "src/guide_example.py"),
          match[1] + "\n",
        );
        await run(["src/guide_example.py"]);
        if (template === "machine-learning")
          await run(["-c", "import pycaret.classification"]);
      }
      results.push({ platform, template, status: "passed" });
      console.log(platform + " " + template + " guide: PASS");
      await fs.writeFile(
        path.join(root, ".runtime-tests/guide-examples-result.json"),
        JSON.stringify(results, null, 2),
      );
    }
})().catch((error) => {
  console.error(error);
  console.error(lines.join("\n").slice(-8000));
  process.exitCode = 1;
});
