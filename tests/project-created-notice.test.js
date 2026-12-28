const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { withVscode, createVscodeMock, Uri } = require("./helpers/vscode.cjs");
function fixture() {
  const mock = createVscodeMock(),
    messages = [],
    directory = fs.mkdtempSync(path.join(os.tmpdir(), "ppc-notice-test-"));
  mock.window.state = { focused: true };
  mock.window.showInformationMessage = (message) => {
    messages.push(message);
    return Promise.resolve();
  };
  delete require.cache[require.resolve("../out/projectCreatedNotice")];
  const api = withVscode(mock, () => require("../out/projectCreatedNotice"));
  const context = {
    globalState: {
      get() {
        throw Error("Must not depend on window-local Memento");
      },
    },
    subscriptions: [],
  };
  return { mock, messages, api, context, directory };
}
test("notice crosses independent window storage, matches target and is consumed once", async () => {
  const { mock, messages, api, context, directory } = fixture(),
    uri = Uri.file("C:/new");
  await api.queueProjectCreatedNotice(
    context,
    uri,
    "Created new",
    1000,
    directory,
  );
  mock.workspace.workspaceFolders = [{ uri: Uri.file("C:/other") }];
  await api.showProjectCreatedNotice({}, 2000, directory);
  assert.equal(messages.length, 0);
  mock.workspace.workspaceFolders = [{ uri }];
  await api.showProjectCreatedNotice({}, 2000, directory);
  await api.showProjectCreatedNotice({}, 3000, directory);
  assert.deepEqual(messages, ["Created new"]);
  assert.equal(fs.readdirSync(directory).length, 0);
});
test("notice is retained until target window gains focus", async () => {
  const { mock, messages, api, context, directory } = fixture(),
    uri = Uri.file("C:/new");
  await api.queueProjectCreatedNotice(
    context,
    uri,
    "Created new",
    1000,
    directory,
  );
  mock.workspace.workspaceFolders = [{ uri }];
  mock.window.state.focused = false;
  await api.showProjectCreatedNotice({}, 2000, directory);
  assert.equal(messages.length, 0);
  mock.window.state.focused = true;
  await api.showProjectCreatedNotice({}, 3000, directory);
  assert.deepEqual(messages, ["Created new"]);
});
test("expired and future notices are discarded without notification", async () => {
  for (const now of [0, 10000000]) {
    const { mock, messages, api, context, directory } = fixture(),
      uri = Uri.file("C:/test");
    mock.workspace.workspaceFolders = [{ uri }];
    await api.queueProjectCreatedNotice(
      context,
      uri,
      "Created test",
      1000,
      directory,
    );
    await api.showProjectCreatedNotice({}, now, directory);
    assert.equal(messages.length, 0);
    assert.equal(fs.readdirSync(directory).length, 0);
  }
});
