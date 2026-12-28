const test = require("node:test"),
  assert = require("node:assert/strict");
const { withVscode, createVscodeMock } = require("./helpers/vscode.cjs");
function fixture() {
  const mock = createVscodeMock(),
    data = new Map(),
    events = {};
  let q;
  mock.ThemeIcon = class {
    constructor(id) {
      this.id = id;
    }
  };
  mock.QuickInputButtons = { Back: {} };
  mock.window.createQuickPick = () => {
    q = {
      value: "",
      items: [],
      selectedItems: [],
      enabled: true,
      show() {},
      hide() {
        events.hide?.();
      },
      dispose() {
        this.disposed = true;
      },
    };
    for (const [method, event] of Object.entries({
      onDidChangeValue: "value",
      onDidAccept: "accept",
      onDidTriggerButton: "button",
      onDidHide: "hide",
    }))
      q[method] = (fn) => {
        events[event] = fn;
        return { dispose() {} };
      };
    return q;
  };
  delete require.cache[require.resolve("../out/databricksWorkspaceHistory")];
  const api = withVscode(mock, () =>
    require("../out/databricksWorkspaceHistory"),
  );
  const context = {
    globalState: {
      get: (key) => data.get(key),
      update: async (key, value) => {
        data.set(key, value);
      },
    },
  };
  return { mock, api, context, events, picker: () => q };
}
test("workspace history normalizes, deduplicates, remembers last use and rejects credentials/query/path", async () => {
  const { api, context } = fixture();
  for (const url of [
    "https://a.example",
    "https://b.example/",
    " https://a.example/ ",
    "https://user:token@evil.example",
    "https://evil.example/?token=secret",
    "https://evil.example/path",
  ]) {
    await api.rememberWorkspace(context, url);
  }
  assert.deepEqual(api.workspaceHistory(context), [
    "https://a.example",
    "https://b.example",
  ]);
  await api.forgetWorkspace(context, "https://a.example");
  assert.deepEqual(api.workspaceHistory(context), ["https://b.example"]);
});
test("workspace picker pre-fills last URL and accepts a different typed host", async () => {
  const { api, context, events, picker } = fixture();
  await api.rememberWorkspace(context, "https://a.example");
  const flow = api.chooseWorkspaceHost(context);
  await new Promise(setImmediate);
  const q = picker();
  assert.equal(q.value, "https://a.example");
  q.value = "https://b.example";
  events.value(q.value);
  events.accept();
  assert.equal(await flow, "https://b.example");
  assert.deepEqual(api.workspaceHistory(context), [
    "https://b.example",
    "https://a.example",
  ]);
});
test("trash confirms deletion and returns to workspace picker without accepting it", async () => {
  const { mock, api, context, events, picker } = fixture();
  await api.rememberWorkspace(context, "https://a.example");
  let confirmation = 0;
  mock.window.showQuickPick = async () => {
    picker().hide();
    return "https://a.example";
  };
  mock.window.showWarningMessage = async () => {
    confirmation++;
    return "Delete";
  };
  const flow = api.chooseWorkspaceHost(context);
  await new Promise(setImmediate);
  const q = picker();
  await events.button(
    q.buttons.find((b) => b.tooltip?.startsWith("Delete saved")),
  );
  assert.equal(confirmation, 1);
  assert.deepEqual(api.workspaceHistory(context), []);
  assert.ok(!q.disposed);
  assert.equal(q.value, "");
  q.hide();
  assert.equal(await flow, undefined);
});
