module.exports = function createManagerHarness() {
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
  } = require("../../out/tomlDocument.js");
  const {
    parseJsoncObject,
    mergeJsoncDefaults,
    mergeJsoncRecommendations,
  } = require("../../out/jsoncDocument.js");

  const { Uri, createVscodeMock, driveQuickPick } = require("./vscode.cjs");
  const mockVscode = createVscodeMock();
  const originalLoad = Module._load;
  Module._load = function (request, ...args) {
    return request === "vscode"
      ? mockVscode
      : originalLoad.call(this, request, ...args);
  };
  const {
    createProjectTarget,
    toVscodeWorkspaceUri,
  } = require("../../out/platform.js");
  const {
    parseManifest,
    assertCompatiblePyproject,
  } = require("../../out/projectAdoption.js");
  const { detectExistingModules } = require("../../out/moduleDetection.js");
  const { createProjectFiles } = require("../../out/projectFiles.js");
  const { updateGeneratedProject } = require("../../out/projectUpdater.js");
  const { provisionProject } = require("../../out/projectProvisioner.js");
  const { runProcess } = require("../../out/processRunner.js");
  const { readOrAdoptManifest } = require("../../out/projectAdoption.js");
  const { createProjectCommand } = require("../../out/createProjectCommand.js");
  const { addModuleCommand } = require("../../out/addModuleCommand.js");
  const { loadModules } = require("../../out/moduleRepository.js");
  const { loadTemplates } = require("../../out/templateRepository.js");
  const { resolveModuleDependencies } = require("../../out/moduleGraph.js");
  const {
    updateProjectStructure,
    mergeStructureReadme,
  } = require("../../out/projectStructure.js");
  const environmentPicker = require("../../out/workEnvironmentWizard");
  environmentPicker.chooseWorkEnvironment = async (databricks = false) =>
    databricks ? "databricks" : "local";
  environmentPicker.chooseInfrastructure = async (
    _environment,
    _modules,
    initial = [],
  ) =>
    initial.filter((id) =>
      ["jupyter", "pyspark-local", "spark-connect"].includes(id),
    );
  const localPicker = require("../../out/localEnvironmentWizard");
  localPicker.chooseExecutionSource = async (target) => {
    const python =
      await require("../../out/pythonManagerWizard").choosePythonProvider(
        target,
      );
    if (!python) return undefined;
    const pythonVersion =
      python.provider === "existing"
        ? undefined
        : await mockVscode.window.showInputBox({
            title: "Python Project Creator - Python version",
            value: "3.11",
          });
    return { environment: "local", python, pythonVersion };
  };
  localPicker.chooseLocalConfiguration = async (
    provider,
    defaultVersion,
    _modules,
    initial = [],
    fixedVersion,
  ) => {
    const pythonVersion =
      fixedVersion ??
      (await mockVscode.window.showInputBox({
        title: "Python Project Creator — Step 8: Python version",
        value: defaultVersion,
      }));
    if (pythonVersion === undefined) return undefined;
    const manager =
      provider === "conda"
        ? { id: "conda" }
        : await mockVscode.window.showQuickPick(
            require("../../out/tooling").managers.map((id) => ({
              id,
              label: id,
            })),
            { title: "Python Project Creator — Step 9: Project manager" },
          );
    if (!manager) return undefined;
    return {
      projectManager: manager.id,
      pythonVersion,
      infrastructure: initial.filter((id) =>
        ["jupyter", "pyspark-local", "spark-connect"].includes(id),
      ),
    };
  };
  const pickerModule = require("../../out/projectSetupPreview");
  pickerModule.pickProjectSetup = async (_inspect, _preview, nameOptions) => {
    const mapping = {
      git: "initializeGit",
      packages: "installPackages",
      open: "openInVscode",
      format: "formatOnSave",
      fix: "fixOnSave",
      extensions: "extensions",
      tasks: "tasks",
      debug: "debug",
    };
    const selected = await mockVscode.window.showQuickPick(
      Object.entries(mapping).map(([id, key]) => ({ id, key, picked: true })),
      {
        title: "Python Project Creator � Step 8: Project setup",

        canPickMany: true,
      },
    );
    if (!selected) return undefined;
    const result = new Set(selected.map((item) => item.id));
    if (nameOptions) {
      const name = await mockVscode.window.showInputBox({
        title: "Step 10: Project setup — Project name",
        value: nameOptions.suggestedName,
      });
      if (name === undefined) return undefined;
      result.add(`name:${name}`);
    }
    return result;
  };

  const libraryPicker = require("../../out/libraryPicker");

  const { libraryCatalog } = require("../../out/libraryCatalog");

  libraryPicker.chooseLibraryGroups = async (_preset, ids) => {
    const selected = await mockVscode.window.showQuickPick(
      libraryCatalog
        .filter((lib) => !lib.capabilityId)
        .map((lib) => ({ ...lib, picked: ids.includes(lib.id) })),
      {
        title: "Python Project Creator — Step 3: Libraries by application",
        canPickMany: true,
      },
    );

    return selected && selected.map((lib) => lib.id);
  };
  Module._load = originalLoad;
  const resourceRoot = Uri.file(path.resolve(__dirname, "../.."));
  const { managers, runPrefix } = require("../../out/managerPolicy");
  const {
    highestVersion,
    compatibleManagers,
    isInterpreterPath,
    resolvePython,
  } = require("../../out/pythonProviders");
  const tooling = require("../../out/tooling");
  const { choosePythonProvider } = require("../../out/pythonManagerWizard");
  const {
    planCondaSpecification,
    nativeRequirement,
    condaRequirements,
  } = require("../../out/condaEnvironment");
  const { renderGuide, guideIdsForProject } = require("../../out/guideContent");
  const {
    renderPyproject,
    renderReadme,
    renderVscodeSettings,
    renderPreCommitConfig,
  } = require("../../out/render");
  const { runProjectWizard } = require("../../out/wizard");
  const token = {
    isCancellationRequested: false,
    onCancellationRequested: () => ({ dispose() {} }),
  };
  const output = { append() {}, appendLine() {} };
  const sample = {
    schemaVersion: 1,
    projectName: "demo",
    packageName: "demo",
    templateId: "minimal",
    templateLabel: "Minimal",
    profile: "custom",
    modules: [],
    pythonRequested: "3.11",
    pythonResolved: "3.11.15",
  };

  return {
    test,
    assert,
    fs,
    path,
    os,
    Module,
    dependencyName,
    readTomlStringArray,
    readTomlStringFromSection,
    mergeTomlStringArrayInSection,
    hasTomlSection,
    insertBeforeBuildSystem,
    parseJsoncObject,
    mergeJsoncDefaults,
    mergeJsoncRecommendations,
    Uri,
    createVscodeMock,
    driveQuickPick,
    mockVscode,
    originalLoad,
    createProjectTarget,
    toVscodeWorkspaceUri,
    parseManifest,
    assertCompatiblePyproject,
    detectExistingModules,
    createProjectFiles,
    updateGeneratedProject,
    provisionProject,
    runProcess,
    readOrAdoptManifest,
    createProjectCommand,
    addModuleCommand,
    loadModules,
    loadTemplates,
    resolveModuleDependencies,
    updateProjectStructure,
    mergeStructureReadme,
    resourceRoot,
    managers,
    runPrefix,
    highestVersion,
    compatibleManagers,
    isInterpreterPath,
    resolvePython,
    tooling,
    choosePythonProvider,
    planCondaSpecification,
    nativeRequirement,
    condaRequirements,
    renderGuide,
    guideIdsForProject,
    renderPyproject,
    renderReadme,
    renderVscodeSettings,
    renderPreCommitConfig,
    runProjectWizard,
    token,
    output,
    sample,
  };
};
