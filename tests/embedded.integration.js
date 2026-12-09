// Real formatter processes with an API harness. Host undo/save is tested separately.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { Uri, createVscodeMock, withVscode } = require("./helpers/vscode.cjs");
const windowsRoot = path.resolve(
  __dirname,
  "..",
  ".runtime-tests",
  "ms15-project",
);
const wsl = process.env.PPC_MS15_WSL === "1";
const root = wsl
  ? "\\\\wsl.localhost\\Ubuntu-22.04" +
    require("node:fs")
      .readFileSync(
        path.resolve(windowsRoot, "..", "ms15-wsl-root.txt"),
        "utf8",
      )
      .trim()
      .replaceAll("/", "\\")
  : windowsRoot;
const makeUri = (value) => {
  const uri = Uri.file(value);
  if (wsl) uri.path = uri.path.replaceAll("\\", "/");
  return uri;
};
const mock = createVscodeMock();
if (wsl) {
  const filePath = (uri) =>
    uri.fsPath.startsWith("/wsl.localhost/")
      ? "\\\\wsl.localhost\\" +
        uri.fsPath.slice("/wsl.localhost/".length).replaceAll("/", "\\")
      : uri.fsPath;
  mock.workspace.fs.stat = async (uri) => {
    const stat = await fs.stat(filePath(uri));
    return { type: stat.isFile() ? 1 : 2 };
  };
  mock.workspace.fs.readFile = (uri) => fs.readFile(filePath(uri));
}

class CancellationTokenSource {
  constructor() {
    this.listeners = new Set();
    this.token = {
      isCancellationRequested: false,
      onCancellationRequested: (callback) => {
        this.listeners.add(callback);
        return { dispose: () => this.listeners.delete(callback) };
      },
    };
  }
  cancel() {
    this.token.isCancellationRequested = true;
    for (const listener of this.listeners) listener();
  }
  dispose() {
    this.listeners.clear();
  }
}
mock.CancellationTokenSource = CancellationTokenSource;
mock.Range = class {
  constructor(start, end) {
    Object.assign(this, { start, end });
  }
};
mock.TextEdit = { replace: (range, newText) => ({ range, newText }) };
mock.workspace.getWorkspaceFolder = () => ({ uri: makeUri(root) });
let enabled = true;
mock.workspace.getConfiguration = () => ({
  get: (name, fallback) =>
    name === "embeddedFormatting.enabled"
      ? enabled
      : name === "embeddedFormatting.rExecutable"
        ? process.env.PPC_MS15_RSCRIPT || "Rscript"
        : fallback,
});
const { embeddedDocumentEdits } = withVscode(mock, () =>
  require("../out/embeddedFormatting"),
);
const fence = "```";
let original = [
  "# Test",
  "",
  fence + "python",
  'print("hello"    )',
  fence,
  "",
  "> " + fence + "python",
  '> print("quoted"    )',
  "> " + fence,
  "",
  fence + "js",
  'const a={name:"hello"};',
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
if (wsl)
  original = [
    "# Test",
    "",
    fence + "python",
    'print("hello"    )',
    fence,
    "",
    "> " + fence + "python",
    '> print("quoted"    )',
    "> " + fence,
    "",
    fence + "js",
    'const a={name:"hello"};',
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
const document = {
  uri: makeUri(path.join(root, "example.md")),
  languageId: "markdown",
  version: 1,
  isClosed: false,
  getText: () => original,
  positionAt: (offset) => offset,
};
const messages = [];
const output = { appendLine: (message) => messages.push(message) };
const tokenSource = new CancellationTokenSource();
(async () => {
  const checks = [];
  if (wsl) {
    for (const name of [
      ".python-project-creator.json",
      "pyproject.toml",
      ".prettierrc.json",
    ])
      await fs.copyFile(path.join(windowsRoot, name), path.join(root, name));
  }
  let edits = await embeddedDocumentEdits(
    document,
    { tabSize: 2, insertSpaces: true },
    tokenSource.token,
    output,
  );
  assert.equal(edits.length, 1, messages.join("\n"));
  const text = edits[0].newText;
  await fs.writeFile(path.join(root, "runtime-output.md"), text);
  for (const value of [
    "print('hello')",
    "> print('quoted')",
    "const a = { name: 'hello' };",
    "a = 1",
    "x <- c(1, 2, 3)",
    "[1, 2, 3]",
    "print('after')",
    "if:\n",
    " KEEP    ME \n",
  ])
    assert.ok(
      (wsl && ["a = 1", "x <- c(1, 2, 3)", "[1, 2, 3]"].includes(value)) ||
        text.includes(value),
      `Missing ${value}\n${text}\n${messages.join("\n")}`,
    );
  checks.push(
    wsl
      ? "real WSL Python and bundled JS, UNC project configuration, invalid and unknown snippets preserved"
      : "five real language adapters, project Ruff/Prettier configuration, invalid and unknown snippets preserved",
  );
  document.getText = () => text;
  assert.deepEqual(
    await embeddedDocumentEdits(
      document,
      { tabSize: 2, insertSpaces: true },
      tokenSource.token,
      output,
    ),
    [],
  );
  checks.push("idempotence");
  const quarto = `---\ntitle: Test\n---\n\n${fence}{python label="demo"}\n#| echo: false\nprint("quarto"    )\n${fence}\n`;
  document.languageId = "quarto";
  document.uri = makeUri(path.join(root, "report.qmd"));
  document.getText = () => quarto;
  edits = await embeddedDocumentEdits(
    document,
    { tabSize: 2, insertSpaces: true },
    tokenSource.token,
    output,
  );
  assert.equal(
    edits[0].newText,
    quarto.replace('print("quarto"    )', "print('quarto')"),
  );
  checks.push("Quarto metadata and cell options");
  const manifestPath = path.join(root, ".python-project-creator.json");
  const savedManifest = await fs.readFile(manifestPath, "utf8");
  try {
    const manifest = JSON.parse(savedManifest);
    manifest.modules = [];
    await fs.writeFile(manifestPath, JSON.stringify(manifest));
    assert.deepEqual(
      await embeddedDocumentEdits(
        document,
        { tabSize: 2, insertSpaces: true },
        tokenSource.token,
        output,
      ),
      [],
    );
  } finally {
    await fs.writeFile(manifestPath, savedManifest);
  }
  checks.push("Ruff deselection leaves Python examples alone");
  const prettierPath = path.join(root, ".prettierrc.json");
  const savedPrettier = await fs.readFile(prettierPath, "utf8");
  const savedSource = document.getText;
  try {
    const conf = JSON.parse(savedPrettier);
    conf.overrides = [{ files: "*.js", options: { semi: false } }];
    await fs.writeFile(prettierPath, JSON.stringify(conf));
    document.languageId = "markdown";
    document.uri = makeUri(path.join(root, "example.md"));
    document.getText = () => '```js\nconst a={name:"hello"};\n```\n';
    const overrideEdits = await embeddedDocumentEdits(
      document,
      { tabSize: 2, insertSpaces: true },
      tokenSource.token,
      output,
    );
    assert.ok(
      overrideEdits[0].newText.includes("const a = { name: 'hello' }\n"),
    );
  } finally {
    await fs.writeFile(prettierPath, savedPrettier);
    document.getText = savedSource;
    document.languageId = "quarto";
  }
  checks.push("live project Prettier overrides for JavaScript blocks");
  enabled = false;
  assert.deepEqual(
    await embeddedDocumentEdits(
      document,
      { tabSize: 2, insertSpaces: true },
      tokenSource.token,
      output,
    ),
    [],
  );
  enabled = true;
  mock.workspace.isTrusted = false;
  assert.deepEqual(
    await embeddedDocumentEdits(
      document,
      { tabSize: 2, insertSpaces: true },
      tokenSource.token,
      output,
    ),
    [],
  );
  mock.workspace.isTrusted = true;
  const pending = embeddedDocumentEdits(
    document,
    { tabSize: 2, insertSpaces: true },
    tokenSource.token,
    output,
  );
  setTimeout(() => {
    document.version++;
  }, 10);
  assert.deepEqual(await pending, []);
  checks.push("opt-out, trust gate and concurrent edit rejection");
  tokenSource.cancel();
  assert.deepEqual(
    await embeddedDocumentEdits(
      document,
      { tabSize: 2, insertSpaces: true },
      tokenSource.token,
      output,
    ),
    [],
  );
  checks.push("cancellation");
  console.log(JSON.stringify({ status: "passed", checks, messages }, null, 2));
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
