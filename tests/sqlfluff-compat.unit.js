// Tests the patched upstream class, not a reimplementation of its scheduling.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { Uri, createVscodeMock, withVscode } = require("./helpers/vscode.cjs");
const root = path.resolve(
  __dirname,
  "..",
  ".runtime-tests/sqlfluff-compat-source/out-test/src",
);
const mock = createVscodeMock();
mock.window.createOutputChannel = () => ({ appendLine() {}, append() {} });
const events = {};
const diagnostics = new Map();
for (const name of [
  "onDidOpenTextDocument",
  "onDidCloseTextDocument",
  "onDidChangeTextDocument",
  "onDidSaveTextDocument",
  "onDidChangeConfiguration",
]) {
  mock.workspace[name] = (fn, self) => {
    events[name] = (arg) => fn.call(self, arg);
    return { dispose() {} };
  };
}
let mode = "onType",
  calls = [],
  handler;
mock.workspace.workspaceFolders = [{ uri: Uri.file("C:/workspace") }];
mock.workspace.getConfiguration = () => ({
  get: (name, fallback) =>
    ({
      run: mode,
      delay: 25,
      lintEntireProject: false,
      workingDirectory: "C:/workspace",
      arguments: [],
      suppressNotifications: false,
    })[name] ?? fallback,
});
mock.languages = {
  createDiagnosticCollection: () => ({
    set: (uri, values) => diagnostics.set(uri.toString(), values),
    delete: (uri) => diagnostics.delete(uri.toString()),
    clear() {},
    dispose() {},
  }),
};
mock.DiagnosticSeverity = { Error: 0, Warning: 1, Information: 2, Hint: 3 };
const modules = withVscode(mock, () => ({
  Provider: require(path.join(root, "features/providers/linter/lint")).default,
  SQLFluff: require(path.join(root, "features/providers/sqlfluff")).default,
  Utilities: require(path.join(root, "features/helper/utilities")).default,
}));
modules.Utilities.outputChannel = { appendLine() {} };
modules.SQLFluff.run = async (...args) => {
  calls.push(args);
  return handler ? handler(...args) : { succeeded: true, lines: [] };
};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const doc = (virtual = true) => ({
  uri: Uri.file(
    virtual
      ? "C:/temp/.vdoc.00000000-0000-4000-8000-000000000001.sql"
      : "C:/workspace/normal.sql",
  ),
  get fileName() {
    return this.uri.fsPath;
  },
  languageId: "sql",
  isClosed: false,
  isUntitled: false,
  version: 1,
  text: "select 1",
  getText() {
    return this.text;
  },
});
const setup = () => {
  calls = [];
  handler = undefined;
  diagnostics.clear();
  mode = "onType";
  const p = new modules.Provider({
    languageId: ["sql"],
    process: () => [
      { filePath: "stdin", diagnostics: [{ message: "result" }] },
    ],
  });
  p.activate([]);
  return p;
};

test("virtual document queued on open uses the snapshot through stdin", async () => {
  const provider = setup(),
    document = doc();
  events.onDidOpenTextDocument(document);
  await pause(70);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][3].fileContents, "select 1");
  assert.equal(calls[0][3].filePath, document.fileName);
  provider.dispose();
});
test("closing or repurposing virtual documents cancels pending lint", async () => {
  for (const close of [true, false]) {
    const provider = setup(),
      document = doc();
    events.onDidOpenTextDocument(document);
    if (close) {
      document.isClosed = true;
      await events.onDidCloseTextDocument(document);
    } else document.languageId = "plaintext";
    await pause(70);
    assert.equal(calls.length, 0);
    provider.dispose();
  }
});
test("normal saved files and dirty onType behavior remain unchanged", async () => {
  const provider = setup(),
    document = doc(false);
  await provider.doLint(document, false);
  assert.equal(calls[0][3].fileContents, undefined);
  await provider.doLint(document, true);
  assert.equal(calls[1][3].fileContents, "select 1");
  mode = "onSave";
  await provider.doLint(document, true);
  assert.equal(calls[2][3].fileContents, undefined);
  await provider.doLint(doc(), true);
  assert.equal(calls[3][3].fileContents, "select 1");
  provider.dispose();
});
test("obsolete virtual results and empty virtual cells are discarded", async () => {
  const provider = setup(),
    document = doc();
  let release;
  handler = () =>
    new Promise((resolve) => {
      release = resolve;
    });
  const pending = provider.doLint(document, false);
  document.version++;
  release({ succeeded: true, lines: ["result"] });
  await pending;
  assert.equal(diagnostics.size, 0);
  handler = undefined;
  document.text = "   ";
  await provider.doLint(document, false);
  assert.equal(calls.length, 1);
  provider.dispose();
});
test("configuration reload and disposal cancel pending work", async () => {
  const provider = setup(),
    document = doc();
  events.onDidOpenTextDocument(document);
  events.onDidChangeConfiguration({});
  await pause(70);
  assert.equal(calls.length, 0);
  events.onDidOpenTextDocument(document);
  provider.dispose();
  await pause(70);
  assert.equal(calls.length, 0);
});
