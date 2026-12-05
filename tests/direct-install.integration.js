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
const {
  updateProjectStructure,
  mergeStructureReadme,
} = require("../out/projectStructure.js");
Module._load = originalLoad;
const resourceRoot = Uri.file(path.resolve(__dirname, ".."));
const { installDirectTool } = require("../out/directToolInstaller");
const { runTarget } = require("../out/tooling");
const token = {
  isCancellationRequested: false,
  onCancellationRequested: () => ({ dispose() {} }),
};
const testRoot = path.resolve(__dirname, "..", ".runtime-tests");
const lines = [];
const output = {
  append: (x) => lines.push(x),
  appendLine: (x) => lines.push(x),
};
(async () => {
  await fs.mkdir(testRoot, { recursive: true });
  const platform = process.argv[2] || "windows";
  const results = [];
  const target =
    platform === "wsl"
      ? {
          kind: "wsl",
          distroName: "Ubuntu-22.04",
          linuxPath: "/var/tmp/ppc-validation",
        }
      : { kind: "windows", projectPath: path.resolve(__dirname) };
  for (const id of ["hatch", "poetry", "pdm"]) {
    console.log(platform + " direct " + id + ": installing");
    const base =
      platform === "wsl"
        ? "/var/tmp/ppc-validation/direct-" + id + "-" + Date.now()
        : path.resolve(testRoot, "direct-" + id + "-" + Date.now());
    const executable = await installDirectTool(
      id,
      target,
      output,
      token,
      id === "hatch"
        ? base + (platform === "wsl" ? "/hatch" : "/hatch.exe")
        : base,
    );
    const version = await runTarget(
      target,
      executable,
      ["--version"],
      output,
      token,
    );
    results.push({
      id,
      executable,
      version: version.stdout.trim(),
      status: "passed",
    });
    console.log(platform + " direct " + id + ": PASS " + version.stdout.trim());
  }
  await fs.writeFile(
    path.join(testRoot, "direct-install-" + platform + "-result.json"),
    JSON.stringify(results, null, 2),
  );
})()
  .catch((error) => {
    console.error(error);
    console.error(lines.join("\n").slice(-4000));
    process.exitCode = 1;
  })
  .finally(async () => {
    await fs.writeFile(
      path.join(
        testRoot,
        "direct-install-" + (process.argv[2] || "windows") + ".log",
      ),
      lines.join("\n"),
    );
  });
