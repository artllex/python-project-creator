const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const Module = require("node:module");
const {
  dependencyName,
  readTomlStringArray,
  readTomlStringFromSection,
  mergeTomlStringArrayInSection,
  hasTomlSection,
  insertBeforeBuildSystem,
} = require("../out/tomlDocument.js");
const {
  parseJsoncObject,
  mergeJsoncDefaults,
  mergeJsoncRecommendations,
} = require("../out/jsoncDocument.js");

// A filesystem-backed VS Code API substitute: exercises the real generated-file
// pipeline without launching an extension host or executing system installers.
class Uri {
  constructor(scheme, authority, p) {
    this.scheme = scheme;
    this.authority = authority;
    this.path = p;
    this.fsPath = p;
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
const mockVscode = {
  Uri,
  FileSystemError,
  workspace: {
    isTrusted: true,
    fs: {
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
const originalLoad = Module._load;
Module._load = function (request, ...args) {
  return request === "vscode"
    ? mockVscode
    : originalLoad.call(this, request, ...args);
};
const {
  createProjectTarget,
  toVscodeWorkspaceUri,
} = require("../out/platform.js");
const {
  parseManifest,
  assertCompatiblePyproject,
} = require("../out/projectAdoption.js");
const { detectExistingModules } = require("../out/moduleDetection.js");
const { createProjectFiles } = require("../out/projectFiles.js");
const { updateGeneratedProject } = require("../out/projectUpdater.js");
const { provisionProject } = require("../out/projectProvisioner.js");
const { runProcess } = require("../out/processRunner.js");
const { readOrAdoptManifest } = require("../out/projectAdoption.js");
const { createProjectCommand } = require("../out/createProjectCommand.js");
const { addModuleCommand } = require("../out/addModuleCommand.js");
const { loadModules } = require("../out/moduleRepository.js");
const { loadTemplates } = require("../out/templateRepository.js");
const { resolveModuleDependencies } = require("../out/moduleGraph.js");
Module._load = originalLoad;
const resourceRoot = Uri.file(path.resolve(__dirname, ".."));
const { renderPyproject } = require("../out/render.js");
(async () => {
  const [modules, templates] = await Promise.all([
    loadModules(resourceRoot),
    loadTemplates(resourceRoot),
  ]);
  const folder = path.join(
    __dirname,
    "..",
    ".runtime-tests",
    "template-validation",
  );
  await fs.mkdir(folder, { recursive: true });
  for (const template of templates) {
    for (const allModules of [false, true]) {
      const options = {
        projectName: "syntax-demo",
        packageName: "syntax_demo",
        pythonVersion: "3.11",
        template,
        profile: allModules ? "strict" : "custom",
        modules: allModules
          ? resolveModuleDependencies(
              modules.map((m) => m.id),
              modules,
            )
          : [],
        actions: {
          initializeGit: false,
          installPackages: false,
          openInVscode: false,
        },
      };
      await fs.writeFile(
        path.join(
          folder,
          template.id + (allModules ? "-all" : "-none") + ".toml",
        ),
        renderPyproject(options),
      );
    }
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
