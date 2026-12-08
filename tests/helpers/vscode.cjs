const fs = require("node:fs/promises");
const path = require("node:path");
const Module = require("node:module");
class Uri {
  constructor(scheme, authority, p) {
    Object.assign(this, { scheme, authority, path: p, fsPath: p });
  }
  static file(p) {
    return new Uri("file", "", p);
  }
  static from({ scheme, authority = "", path: p }) {
    return new Uri(scheme, authority, p);
  }
  static joinPath(uri, ...parts) {
    return new Uri(
      uri.scheme,
      uri.authority,
      path.posix.join(uri.path, ...parts),
    );
  }
  toString() {
    return `${this.scheme}://${this.authority}${this.path}`;
  }
}
class FileSystemError extends Error {}
function createVscodeMock() {
  return {
    ConfigurationTarget: { Global: 1 },
    commands: { executeCommand: async () => undefined },
    ProgressLocation: { Notification: 15 },
    QuickPickItemKind: { Separator: -1 },
    extensions: { all: [], getExtension: () => undefined },
    Uri,
    FileSystemError,
    FileType: { File: 1, Directory: 2, SymbolicLink: 64 },
    workspace: {
      isTrusted: true,
      fs: {
        readDirectory: async (u) =>
          (await fs.readdir(u.fsPath, { withFileTypes: true })).map((entry) => [
            entry.name,
            entry.isFile() ? 1 : entry.isDirectory() ? 2 : 64,
          ]),
        readFile: (u) => fs.readFile(u.fsPath),
        writeFile: (u, b) => fs.writeFile(u.fsPath, b),
        stat: (u) => fs.stat(u.fsPath),
        createDirectory: (u) => fs.mkdir(u.fsPath, { recursive: true }),
        delete: (u, o) =>
          fs.rm(u.fsPath, { recursive: o.recursive, force: true }),
        rename: (a, b) => fs.rename(a.fsPath, b.fsPath),
      },
    },
    window: { showErrorMessage: async () => undefined },
  };
}
function withVscode(mock, load) {
  const original = Module._load;
  Module._load = function (request, ...args) {
    return request === "vscode" ? mock : original.call(this, request, ...args);
  };
  try {
    return load();
  } finally {
    Module._load = original;
  }
}
// Real QuickPick event semantics, with no showQuickPick/showInputBox translation.
function driveQuickPick(mock, steps, inspect = () => {}) {
  mock.window.createQuickPick = () => {
    const listeners = {};
    const picker = {
      items: [],
      selectedItems: [],
      value: "",
      disposed: false,
      onDidAccept: (f) => {
        listeners.accept = f;
        return { dispose() {} };
      },
      onDidHide: (f) => {
        listeners.hide = f;
        return { dispose() {} };
      },
      dispose() {
        picker.disposed = true;
      },
      show() {
        inspect(picker);
        for (const step of steps) {
          if (picker.disposed) break;
          if (step.type === "input") picker.value = step.value;
          if (step.type === "select")
            picker.selectedItems = [picker.items.find(step.predicate)];
          if (step.type === "accept") listeners.accept();
          if (step.type === "hide") listeners.hide();
          if (step.type === "inspect") step.run(picker);
        }
        if (!picker.disposed)
          throw new Error("QuickPick scenario did not finish");
      },
    };
    return picker;
  };
}
module.exports = { Uri, createVscodeMock, withVscode, driveQuickPick };
