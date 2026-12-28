import { selectedTemplateRequirements } from "./projectDependencies";
import { integrationRequirements } from "./integrationRequirements";
import { writeTemplateExample } from "./templateExample";
import { planEditorFiles } from "./editorTasks";
import { writeModuleAssets } from "./moduleAssets";
import {
  validateCondaSpecification,
  condaRequirements,
} from "./condaEnvironment";
import * as vscode from "vscode";
import { versionMatchesRequest } from "./pythonRequest";

import {
  ModuleId,
  ProjectManifest,
  ProjectOptions,
  ProjectTarget,
  QuartoRuntime,
} from "./models";
import { hasModule, moduleIds } from "./moduleGraph";
import { updateProjectDocumentation } from "./projectDocumentation";
import {
  moduleConfigSectionNames,
  renderModuleToolConfig,
  renderPreCommitConfig,
  renderPytestSmokeTest,
  renderQuartoConfig,
  renderQuartoReport,
  renderVscodeExtensions,
  renderVscodeSettings,
} from "./render";
import {
  insertBeforeBuildSystem,
  ensureHatchDirectReferences,
  mergeTomlStringArrayInSection,
  hasTomlSection,
  dependencyName,
  readTomlStringArray,
} from "./tomlDocument";
import { ProjectFilePlan, WorkspaceAccess } from "./filePlan";
import { parseDocument } from "yaml";

import {
  parseJsoncObject,
  mergeJsoncDefaults,
  mergeJsoncRecommendations,
} from "./jsoncDocument";

export async function updateGeneratedProject(
  target: ProjectTarget,
  previousManifest: ProjectManifest,
  options: ProjectOptions,
  addedModuleIds: ModuleId[],
  quarto: QuartoRuntime | undefined,
  gitRepositoryExists: boolean,
): Promise<void> {
  const io = new ProjectFilePlan();
  const pinUri = vscode.Uri.joinPath(target.projectUri, ".python-version");
  const previousPin = (await io.uriExists(pinUri))
    ? (await io.readText(pinUri)).trim()
    : undefined;
  if (
    previousPin &&
    !versionMatchesRequest(previousManifest.pythonResolved, previousPin)
  )
    throw new Error(
      "Python pin conflicts with the resolved interpreter. No configuration was updated.",
    );
  const vscodeFiles = await planVscodeFiles(target, options, quarto, io);
  await planEditorFiles(target, options, io);
  const pyproject = await planPyproject(
    target.projectUri,
    options,
    addedModuleIds,
    io,
    options.templateUpdate === true ||
      previousManifest.templateId !== options.template.id,
  );
  if (options.projectManager === "conda") {
    condaRequirements(pyproject.content);
    const uri = vscode.Uri.joinPath(target.projectUri, "environment.yml");
    if (await io.uriExists(uri))
      validateCondaSpecification(
        await io.readText(uri),
        previousManifest.pythonResolved,
      );
  }
  await io.writeText(pyproject.uri, pyproject.content);
  await createModuleFiles(target, options, addedModuleIds, io);
  await updateGitignore(target.projectUri, options, io);
  await io.createDirectory(vscode.Uri.joinPath(target.projectUri, ".vscode"));
  for (const file of vscodeFiles) {
    if (file.changed) await io.writeText(file.uri, file.content);
  }
  if (
    options.localEnvironment !== false &&
    previousPin !== previousManifest.pythonResolved
  )
    await io.writeText(pinUri, previousManifest.pythonResolved + "\n");
  await writeModuleAssets(target.projectUri, options, io);
  await writeTemplateExample(target.projectUri, options, io);
  for (const folder of options.template.folders) {
    const uri = vscode.Uri.joinPath(target.projectUri, ...folder.split("/"));
    await io.createDirectory(uri);
    const keep = vscode.Uri.joinPath(uri, ".gitkeep");
    if (!(await io.uriExists(keep))) await io.writeText(keep, "");
  }
  const readmeUri = vscode.Uri.joinPath(target.projectUri, "README.md");
  if (await io.uriExists(readmeUri)) {
    const readme = await io.readText(readmeUri);
    const line = `- Template: ${previousManifest.templateLabel}`;
    await io.writeText(
      readmeUri,
      readme
        .split("\n")
        .map((text) =>
          text.trimEnd() === line
            ? `- Template: ${options.template.label}${text.endsWith("\r") ? "\r" : ""}`
            : text,
        )
        .join("\n"),
    );
  }
  await updateManifest(target.projectUri, previousManifest, options, io);
  await updateProjectDocumentation(
    target.projectUri,
    options,
    gitRepositoryExists ||
      options.actions.initializeGit ||
      hasModule(options.modules, "pre-commit"),
    io,
  );
  await io.apply();
}

async function planPyproject(
  rootUri: vscode.Uri,
  options: ProjectOptions,
  addedModuleIds: ModuleId[],
  io: WorkspaceAccess,
  includeTemplate = false,
): Promise<{ uri: vscode.Uri; content: string }> {
  const uri = vscode.Uri.joinPath(rootUri, "pyproject.toml");
  let content = await io.readText(uri);
  const added = options.modules.filter((module) =>
    addedModuleIds.includes(module.id),
  );
  const runtime = [
    ...(includeTemplate ? selectedTemplateRequirements(options.template) : []),
    ...integrationRequirements(options.modules.map((module) => module.id)),
    ...added.flatMap((module) => module.runtimeDependencies),
  ];
  const dev = [
    ...(includeTemplate ? options.template.devDependencies : []),
    ...added.flatMap((module) => module.devDependencies),
  ];
  const sparkPackages = new Set(
    [
      ...readTomlStringArray(content, "project", "dependencies"),
      ...readTomlStringArray(content, "dependency-groups", "dev"),
      ...runtime,
      ...dev,
    ].map(dependencyName),
  );
  if (sparkPackages.has("pyspark") && sparkPackages.has("pyspark-client"))
    throw new Error(
      "PySpark Local and Spark Connect Client cannot share an environment. No project files were updated.",
    );
  if (
    addedModuleIds.includes("mypy") &&
    [
      ...readTomlStringArray(content, "project", "dependencies"),
      ...runtime,
    ].some((requirement) => dependencyName(requirement) === "pandas")
  ) {
    dev.push("pandas-stubs", "types-python-dateutil");
  }
  content = mergeTomlStringArrayInSection(
    content,
    "project",
    "dependencies",
    runtime,
  );
  content = mergeTomlStringArrayInSection(
    content,
    "dependency-groups",
    "dev",
    dev,
  );

  content = ensureHatchDirectReferences(content);

  for (const moduleId of addedModuleIds) {
    const sections = moduleConfigSectionNames(moduleId);
    if (sections.length === 0) {
      continue;
    }
    const missingAll = sections.every(
      (section) => !hasTomlSection(content, section),
    );
    if (missingAll) {
      content = insertBeforeBuildSystem(
        content,
        renderModuleToolConfig(options, moduleId),
      );
    }
  }

  return { uri, content };
}

async function createModuleFiles(
  target: ProjectTarget,
  options: ProjectOptions,
  addedModuleIds: ModuleId[],
  io: WorkspaceAccess,
): Promise<void> {
  const rootUri = target.projectUri;
  for (const name of [".pre-commit-config.yaml", "_quarto.yml"]) {
    const uri = vscode.Uri.joinPath(rootUri, name);
    if (await io.uriExists(uri)) {
      const document = parseDocument(await io.readText(uri), {
        uniqueKeys: true,
      });
      if (document.errors.length)
        throw new Error(
          `Invalid YAML in ${name}; no project files were updated.`,
        );
    }
  }
  const added = new Set(addedModuleIds);
  for (const module of options.modules) {
    if (!added.has(module.id)) {
      continue;
    }
    for (const folder of module.folders) {
      const folderUri = vscode.Uri.joinPath(rootUri, ...folder.split("/"));
      await io.createDirectory(folderUri);
    }
  }

  if (added.has("pytest")) {
    const testsUri = vscode.Uri.joinPath(rootUri, "tests");
    await io.createDirectory(testsUri);
    const testUri = vscode.Uri.joinPath(testsUri, "test_smoke.py");
    if (!(await io.uriExists(testUri))) {
      await io.writeText(testUri, renderPytestSmokeTest(options));
    }
  }

  if (added.has("pre-commit")) {
    const uri = vscode.Uri.joinPath(rootUri, ".pre-commit-config.yaml");
    if (!(await io.uriExists(uri))) {
      await io.writeText(
        uri,
        renderPreCommitConfig(options.projectManager ?? "poetry", target),
      );
    }
  }

  if (added.has("quarto")) {
    const reportsUri = vscode.Uri.joinPath(rootUri, "reports");
    await io.createDirectory(reportsUri);
    const configUri = vscode.Uri.joinPath(rootUri, "_quarto.yml");
    const reportUri = vscode.Uri.joinPath(reportsUri, "index.qmd");
    if (!(await io.uriExists(configUri))) {
      await io.writeText(configUri, renderQuartoConfig());
    }
    if (!(await io.uriExists(reportUri))) {
      await io.writeText(reportUri, renderQuartoReport(options));
    }
  }
}

async function updateGitignore(
  rootUri: vscode.Uri,
  options: ProjectOptions,
  io: WorkspaceAccess,
): Promise<void> {
  const uri = vscode.Uri.joinPath(rootUri, ".gitignore");
  let content = (await io.uriExists(uri)) ? await io.readText(uri) : "";
  const entries: Array<[boolean, string[]]> = [
    [hasModule(options.modules, "databricks"), [".databricks/"]],
    [
      hasModule(options.modules, "smtp-email"),
      [".env", ".env.*", "!.env.example"],
    ],
    [hasModule(options.modules, "ruff"), [".ruff_cache/"]],
    [
      hasModule(options.modules, "pytest"),
      [".pytest_cache/", ".coverage", "coverage.xml", "htmlcov/"],
    ],
    [hasModule(options.modules, "mypy"), [".mypy_cache/"]],
    [hasModule(options.modules, "jupyter"), [".ipynb_checkpoints/"]],
    [hasModule(options.modules, "quarto"), [".quarto/", "_output/"]],
  ];

  const missing = entries
    .filter(([enabled]) => enabled)
    .flatMap(([, values]) => values)
    .filter((entry) => !content.split(/\r?\n/).includes(entry));
  if (missing.length > 0) {
    content = `${content.trimEnd()}\n\n# Added by Python Project Creator\n${missing.join("\n")}\n`;
    await io.writeText(uri, content);
  }
}

async function planVscodeFiles(
  target: ProjectTarget,
  options: ProjectOptions,
  quarto: QuartoRuntime | undefined,
  io: WorkspaceAccess,
): Promise<Array<{ uri: vscode.Uri; content: string; changed: boolean }>> {
  const vscodeUri = vscode.Uri.joinPath(target.projectUri, ".vscode");
  const settingsUri = vscode.Uri.joinPath(vscodeUri, "settings.json");
  const extensionsUri = vscode.Uri.joinPath(vscodeUri, "extensions.json");
  const settingsExists = await io.uriExists(settingsUri);
  const extensionsExists = await io.uriExists(extensionsUri);
  const currentSettings = settingsExists
    ? await io.readText(settingsUri)
    : "{}\n";
  const currentExtensions = extensionsExists
    ? await io.readText(extensionsUri)
    : "{}\n";
  const desiredSettings = parseJsoncObject(
    renderVscodeSettings(target, options, quarto),
  ) as Record<string, unknown>;
  const desiredExtensions = JSON.parse(renderVscodeExtensions(options)) as {
    recommendations: string[];
  };
  const settings = mergeJsoncDefaults(currentSettings, desiredSettings);
  const extensions = mergeJsoncRecommendations(
    currentExtensions,
    desiredExtensions.recommendations,
  );
  return [
    {
      uri: settingsUri,
      content: settings,
      changed: !settingsExists || settings !== currentSettings,
    },
    {
      uri: extensionsUri,
      content: extensions,
      changed: !extensionsExists || extensions !== currentExtensions,
    },
  ];
}

async function updateManifest(
  rootUri: vscode.Uri,
  previousManifest: ProjectManifest,
  options: ProjectOptions,
  io: WorkspaceAccess,
): Promise<void> {
  const updated: ProjectManifest = {
    ...previousManifest,
    additionalRequirements:
      options.template.additionalRequirements ??
      previousManifest.additionalRequirements,
    ai: options.template.ai ?? previousManifest.ai,
    templateId: options.template.id,
    templateLabel: options.template.label,
    templateLibraries: options.template.selectedLibraryIds,
    presetVariantId: options.template.presetVariantId,
    templateExample:
      options.actions.generateExample ?? previousManifest.templateExample,
    editor: options.editor ?? previousManifest.editor,
    projectManager:
      options.localEnvironment === false
        ? undefined
        : (options.projectManager ??
          previousManifest.projectManager ??
          "poetry"),
    pythonProvider:
      options.localEnvironment === false
        ? undefined
        : (options.pythonProvider ?? previousManifest.pythonProvider ?? "uv"),
    pythonExecutable:
      options.pythonExecutable ?? previousManifest.pythonExecutable,
    profile: options.profile,
    modules: moduleIds(options.modules),
  };
  await io.writeText(
    vscode.Uri.joinPath(rootUri, ".python-project-creator.json"),
    `${JSON.stringify(updated, null, 2)}\n`,
  );
}
