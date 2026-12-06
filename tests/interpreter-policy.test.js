const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  isProjectInterpreterPath,
  isManualInterpreterSetting,
} = require("../out/interpreterPolicy");
test("both interpreter backends use normalized exact ownership, preserving similarly named manual environments", () => {
  const root = "C:/project with spaces",
    executable = root + "/.venv/Scripts/python.exe";
  for (const value of [
    "${workspaceFolder}/.venv",
    "${workspaceFolder}/.venv/Scripts/python.exe",
    "c:\\project with spaces\\.venv\\Scripts\\python.exe",
  ])
    assert.ok(isProjectInterpreterPath(value, executable, root), value);
  assert.ok(
    isManualInterpreterSetting(
      "${workspaceFolder}/.venv-custom/Scripts/python.exe",
      executable,
      root,
    ),
  );
  assert.ok(
    isManualInterpreterSetting("C:/other/python.exe", executable, root),
  );
  assert.equal(isManualInterpreterSetting(undefined, executable, root), false);
  assert.ok(
    isProjectInterpreterPath(
      "${workspaceFolder}/.conda",
      root + "/.conda/python.exe",
      root,
    ),
  );
});
