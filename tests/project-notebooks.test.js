const test = require("node:test");
const assert = require("node:assert/strict");
const { Uri, createVscodeMock, withVscode } = require("./helpers/vscode.cjs");
const mock = createVscodeMock();
mock.NotebookCellKind = { Code: 2, Markup: 1 };
mock.languages = {};
const api = withVscode(mock, () => require("../out/projectNotebooks"));
const manifest = {
  schemaVersion: 1,
  projectName: "demo",
  packageName: "demo",
  templateId: "minimal",
  templateLabel: "Minimal",
  profile: "custom",
  modules: ["jupyter"],
  pythonRequested: "3.11",
  pythonResolved: "3.11.15",
  projectManager: "uv",
  pythonProvider: "uv",
};

test("environment matching requires exact local executable path", () => {
  assert.equal(
    api.sameInterpreterPath(
      "C:/demo/.venv/Scripts/python.exe",
      "c:/DEMO/.venv/Scripts/python.exe",
      true,
    ),
    true,
  );
  assert.equal(
    api.sameInterpreterPath(
      "C:/other/.venv/Scripts/python.exe",
      "C:/demo/.venv/Scripts/python.exe",
      true,
    ),
    false,
  );
  assert.equal(
    api.pythonNotebook({ metadata: { language_info: { name: "julia" } } }),
    false,
  );
});

test("managed notebook assigns Python only to plain code and binds once without executing cells", async () => {
  const folder = { uri: Uri.file("C:/demo") };
  mock.workspace.getWorkspaceFolder = () => folder;
  mock.workspace.fs.stat = async () => ({ type: 1 });
  mock.workspace.fs.readFile = async () =>
    Buffer.from(JSON.stringify(manifest));
  mock.NotebookCellKind = { Code: 2, Markup: 1 };
  const converted = [],
    selected = [],
    store = new Map();
  mock.languages = {
    setTextDocumentLanguage: async (doc, language) => {
      converted.push(language);
      doc.languageId = language;
    },
  };
  const notebook = {
    uri: Uri.file("C:/demo/notebooks/test.ipynb"),
    notebookType: "jupyter-notebook",
    metadata: { language_info: { name: "python" } },
    getCells: () => cells,
  };
  const cells = [
    { kind: 2, document: { languageId: "plaintext" } },
    { kind: 1, document: { languageId: "markdown" } },
  ];
  mock.window.activeNotebookEditor = { notebook };
  mock.extensions.getExtension = (id) =>
    id === "ms-toolsai.jupyter"
      ? {
          activate: async () => ({
            openNotebook: async (uri, env) => selected.push(env.path),
          }),
        }
      : {
          activate: async () => ({
            environments: {
              resolveEnvironment: async () => ({
                id: "venv",
                executable: {
                  uri: Uri.file("C:/demo/.venv/Scripts/python.exe"),
                },
              }),
            },
          }),
        };
  const state = {
    get: (key) => store.get(key),
    update: async (key, value) => store.set(key, value),
  };
  const output = { appendLine() {} };
  assert.equal(await api.prepareProjectNotebook(notebook, output, state), true);
  assert.deepEqual(converted, ["python"]);
  assert.deepEqual(selected, ["C:/demo/.venv/Scripts/python.exe"]);
  await api.prepareProjectNotebook(notebook, output, state);
  assert.equal(selected.length, 1);
  mock.workspace.isTrusted = false;
  await api.prepareProjectNotebook(notebook, output, state);
  assert.equal(selected.length, 1);
  mock.workspace.isTrusted = true;
  notebook.metadata = { language_info: { name: "r" } };
  await api.prepareProjectNotebook(notebook, output, state);
  assert.equal(selected.length, 1);
});

test("explicit kernels, opt-out and Databricks are preserved", async () => {
  const folder = { uri: Uri.file("C:/demo") };
  mock.workspace.getWorkspaceFolder = () => folder;
  mock.workspace.isTrusted = true;
  mock.workspace.fs.stat = async () => ({ type: 1 });
  let current = { ...manifest };
  mock.workspace.fs.readFile = async () => Buffer.from(JSON.stringify(current));
  let enabled = true,
    selected = 0;
  mock.workspace.getConfiguration = () => ({ get: () => enabled });
  mock.extensions.getExtension = () => {
    selected++;
    throw Error("Must preserve selection");
  };
  const notebook = {
    uri: Uri.file("C:/demo/notebooks/custom.ipynb"),
    notebookType: "jupyter-notebook",
    metadata: { kernelspec: { name: "custom-python", language: "python" } },
    getCells: () => [{ kind: 2, document: { languageId: "python" } }],
  };
  mock.window.activeNotebookEditor = { notebook };
  const state = { get() {}, async update() {} };
  const output = { appendLine() {} };
  assert.equal(await api.prepareProjectNotebook(notebook, output, state), true);
  enabled = false;
  notebook.metadata = {};
  assert.equal(await api.prepareProjectNotebook(notebook, output, state), true);
  enabled = true;
  current = { ...manifest, modules: ["jupyter", "databricks"] };
  assert.equal(await api.prepareProjectNotebook(notebook, output, state), true);
  assert.equal(selected, 0);
});

test("dirty notebooks and edits made while reading the manifest are never configured", async () => {
  mock.workspace.isTrusted = true;
  mock.workspace.getConfiguration = () => ({ get: () => true });
  mock.workspace.getWorkspaceFolder = () => ({ uri: Uri.file("C:/demo") });
  mock.workspace.fs.stat = async () => ({ type: 1 });
  const notebook = {
    uri: Uri.file("C:/demo/notebooks/edit.ipynb"),
    notebookType: "jupyter-notebook",
    version: 1,
    isDirty: true,
    metadata: {},
    getCells() {
      throw Error("Must not change edited notebook");
    },
  };
  const output = { appendLine() {} },
    state = { get() {}, async update() {} };
  assert.equal(await api.prepareProjectNotebook(notebook, output, state), true);
  notebook.isDirty = false;
  mock.workspace.fs.readFile = async () => {
    notebook.version++;
    return Buffer.from(JSON.stringify(manifest));
  };
  assert.equal(await api.prepareProjectNotebook(notebook, output, state), true);
});

test("workspace-only Databricks assigns Python to plain cells without a local kernel", async () => {
  mock.workspace.isTrusted = true;
  mock.workspace.getWorkspaceFolder = () => ({ uri: Uri.file("C:/demo") });
  mock.workspace.getConfiguration = () => ({ get: () => true });
  mock.workspace.fs.stat = async () => ({ type: 1 });
  mock.workspace.fs.readFile = async () =>
    Buffer.from(
      JSON.stringify({
        ...manifest,
        localEnvironment: false,
        modules: ["databricks"],
        projectManager: undefined,
        pythonProvider: undefined,
        pythonResolved: "",
      }),
    );
  mock.extensions.getExtension = () => {
    throw Error("Must not select a local kernel");
  };
  const cells = [
    { kind: 2, document: { languageId: "plaintext" } },
    { kind: 1, document: { languageId: "markdown" } },
  ];
  mock.languages.setTextDocumentLanguage = async (document, language) => {
    document.languageId = language;
  };
  const notebook = {
    uri: Uri.file("C:/demo/notebooks/remote.ipynb"),
    notebookType: "jupyter-notebook",
    metadata: {},
    getCells: () => cells,
  };
  assert.equal(
    await api.prepareProjectNotebook(
      notebook,
      { appendLine() {} },
      {
        get() {},
        update() {
          throw Error("No local kernel memory");
        },
      },
    ),
    true,
  );
  assert.deepEqual(
    cells.map((c) => c.document.languageId),
    ["python", "markdown"],
  );
  cells[0].document.languageId = "sql";
  await api.prepareProjectNotebook(notebook, { appendLine() {} }, { get() {} });
  assert.equal(cells[0].document.languageId, "sql");
});

test("generated Databricks notebook declares Python for notebook and code cells", () => {
  const resources = require("../resources/databricks-examples.json");
  const notebook = JSON.parse(resources["notebooks/databricks_start.ipynb"]);
  assert.equal(notebook.metadata.language_info.name, "python");
  assert.equal(notebook.metadata.kernelspec.language, "python");
  for (const cell of notebook.cells.filter((c) => c.cell_type === "code"))
    assert.equal(cell.metadata.vscode.languageId, "python");
});

test("new empty cells in dirty/untitled workspace notebooks get Python without touching existing content", async () => {
  mock.workspace.isTrusted = true;
  mock.workspace.getWorkspaceFolder = () => undefined;
  mock.workspace.workspaceFolders = [{ uri: Uri.file("C:/demo") }];
  mock.workspace.getConfiguration = () => ({ get: () => true });
  mock.workspace.fs.stat = async () => ({ type: 1 });
  mock.workspace.fs.readFile = async () =>
    Buffer.from(
      JSON.stringify({
        ...manifest,
        modules: ["databricks"],
        localEnvironment: false,
        pythonResolved: "",
        projectManager: undefined,
        pythonProvider: undefined,
      }),
    );
  const make = (text, language = "plaintext", kind = 2, metadata = {}) => ({
    kind,
    metadata,
    document: { languageId: language, getText: () => text },
  });
  const cells = [
    make(""),
    make("print(42)"),
    make("", "sql"),
    make("", "markdown", 1),
    make("", "plaintext", 2, { vscode: { languageId: "plaintext" } }),
  ];
  const notebook = {
    uri: Uri.from({ scheme: "untitled", path: "Untitled-1.ipynb" }),
    isUntitled: true,
    isDirty: true,
    notebookType: "jupyter-notebook",
    metadata: {},
    getCells: () => cells,
  };
  mock.languages.setTextDocumentLanguage = async (doc, id) => {
    doc.languageId = id;
  };
  await api.initializeEmptyNotebookCells(notebook, cells);
  assert.deepEqual(
    cells.map((c) => c.document.languageId),
    ["python", "plaintext", "sql", "markdown", "plaintext"],
  );
  const next = make("");
  cells.push(next);
  await api.initializeEmptyNotebookCells(notebook, [next]);
  assert.equal(next.document.languageId, "python");
  const removed = make("");
  await api.initializeEmptyNotebookCells(notebook, [removed]);
  assert.equal(removed.document.languageId, "plaintext");
  const r = make("");
  cells.push(r);
  notebook.metadata = { language_info: { name: "r" } };
  await api.initializeEmptyNotebookCells(notebook, [r]);
  assert.equal(r.document.languageId, "plaintext");
});
