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
  mergeTomlStringArrayInSection,
  hasTomlSection,
  dependencyName,
  readTomlStringArray,
} from "./tomlDocument";
import { readText, uriExists, writeText } from "./workspaceFs";

import { mergeJsoncDefaults, mergeJsoncRecommendations } from "./jsoncDocument";

export async function updateGeneratedProject(
  target: ProjectTarget,
  previousManifest: ProjectManifest,
  options: ProjectOptions,
  addedModuleIds: ModuleId[],
  quarto: QuartoRuntime | undefined,
  gitRepositoryExists: boolean,
): Promise<void> {
  const pinUri = vscode.Uri.joinPath(target.projectUri, ".python-version");
  const previousPin = (await uriExists(pinUri))
    ? (await readText(pinUri)).trim()
    : undefined;
  if (
    previousPin &&
    !versionMatchesRequest(previousManifest.pythonResolved, previousPin)
  )
    throw new Error(
      "Python pin conflicts with the resolved interpreter. No configuration was updated.",
    );
  const vscodeFiles = await planVscodeFiles(target, options, quarto);
  const pyproject = await planPyproject(
    target.projectUri,
    options,
    addedModuleIds,
  );
  await writeText(pyproject.uri, pyproject.content);
  await createModuleFiles(target, options, addedModuleIds);
  await updateGitignore(target.projectUri, options);
  await vscode.workspace.fs.createDirectory(
    vscode.Uri.joinPath(target.projectUri, ".vscode"),
  );
  for (const file of vscodeFiles) {
    if (file.changed) await writeText(file.uri, file.content);
  }
  await updateManifest(target.projectUri, previousManifest, options);
  if (previousPin !== previousManifest.pythonResolved)
    await writeText(pinUri, previousManifest.pythonResolved + "\n");
  await updateProjectDocumentation(
    target.projectUri,
    options,
    gitRepositoryExists ||
      options.actions.initializeGit ||
      hasModule(options.modules, "pre-commit"),
  );
}

async function planPyproject(
  rootUri: vscode.Uri,
  options: ProjectOptions,
  addedModuleIds: ModuleId[],
): Promise<{ uri: vscode.Uri; content: string }> {
  const uri = vscode.Uri.joinPath(rootUri, "pyproject.toml");
  let content = await readText(uri);
  const added = options.modules.filter((module) =>
    addedModuleIds.includes(module.id),
  );
  const runtime = added.flatMap((module) => module.runtimeDependencies);
  const dev = added.flatMap((module) => module.devDependencies);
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
): Promise<void> {
  const rootUri = target.projectUri;
  const added = new Set(addedModuleIds);
  for (const module of options.modules) {
    if (!added.has(module.id)) {
      continue;
    }
    for (const folder of module.folders) {
      const folderUri = vscode.Uri.joinPath(rootUri, ...folder.split("/"));
      await vscode.workspace.fs.createDirectory(folderUri);
    }
  }

  if (added.has("pytest")) {
    const testsUri = vscode.Uri.joinPath(rootUri, "tests");
    await vscode.workspace.fs.createDirectory(testsUri);
    const testUri = vscode.Uri.joinPath(testsUri, "test_smoke.py");
    if (!(await uriExists(testUri))) {
      await writeText(testUri, renderPytestSmokeTest(options));
    }
  }

  if (added.has("pre-commit")) {
    const uri = vscode.Uri.joinPath(rootUri, ".pre-commit-config.yaml");
    if (!(await uriExists(uri))) {
      await writeText(
        uri,
        renderPreCommitConfig(options.projectManager ?? "poetry", target),
      );
    }
  }

  if (added.has("quarto")) {
    const reportsUri = vscode.Uri.joinPath(rootUri, "reports");
    await vscode.workspace.fs.createDirectory(reportsUri);
    const configUri = vscode.Uri.joinPath(rootUri, "_quarto.yml");
    const reportUri = vscode.Uri.joinPath(reportsUri, "index.qmd");
    if (!(await uriExists(configUri))) {
      await writeText(configUri, renderQuartoConfig());
    }
    if (!(await uriExists(reportUri))) {
      await writeText(reportUri, renderQuartoReport(options));
    }
  }
}

async function updateGitignore(
  rootUri: vscode.Uri,
  options: ProjectOptions,
): Promise<void> {
  const uri = vscode.Uri.joinPath(rootUri, ".gitignore");
  let content = (await uriExists(uri)) ? await readText(uri) : "";
  const entries: Array<[boolean, string[]]> = [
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
    await writeText(uri, content);
  }
}

async function planVscodeFiles(
  target: ProjectTarget,
  options: ProjectOptions,
  quarto: QuartoRuntime | undefined,
): Promise<Array<{ uri: vscode.Uri; content: string; changed: boolean }>> {
  const vscodeUri = vscode.Uri.joinPath(target.projectUri, ".vscode");
  const settingsUri = vscode.Uri.joinPath(vscodeUri, "settings.json");
  const extensionsUri = vscode.Uri.joinPath(vscodeUri, "extensions.json");
  const settingsExists = await uriExists(settingsUri);
  const extensionsExists = await uriExists(extensionsUri);
  const currentSettings = settingsExists ? await readText(settingsUri) : "{}\n";
  const currentExtensions = extensionsExists
    ? await readText(extensionsUri)
    : "{}\n";
  const desiredSettings = JSON.parse(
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
): Promise<void> {
  const updated: ProjectManifest = {
    ...previousManifest,
    projectManager:
      options.projectManager ?? previousManifest.projectManager ?? "poetry",
    pythonProvider:
      options.pythonProvider ?? previousManifest.pythonProvider ?? "uv",
    pythonExecutable:
      options.pythonExecutable ?? previousManifest.pythonExecutable,
    profile: options.profile,
    modules: moduleIds(options.modules),
  };
  await writeText(
    vscode.Uri.joinPath(rootUri, ".python-project-creator.json"),
    `${JSON.stringify(updated, null, 2)}\n`,
  );
}
