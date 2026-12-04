import * as vscode from "vscode";

import { unique } from "./collections";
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
  effectiveDevDependencies,
  effectiveRuntimeDependencies,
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
} from "./tomlDocument";
import {
  deepMerge,
  readJsonObject,
  readText,
  uriExists,
  writeText,
} from "./workspaceFs";

export async function updateGeneratedProject(
  target: ProjectTarget,
  previousManifest: ProjectManifest,
  options: ProjectOptions,
  addedModuleIds: ModuleId[],
  quarto: QuartoRuntime | undefined,
  gitRepositoryExists: boolean,
): Promise<void> {
  await updatePyproject(target.projectUri, options, addedModuleIds);
  await createModuleFiles(target.projectUri, options, addedModuleIds);
  await updateGitignore(target.projectUri, options);
  await updateVscodeFiles(target, options, quarto);
  await updateManifest(target.projectUri, previousManifest, options);
  await updateProjectDocumentation(
    target.projectUri,
    options,
    gitRepositoryExists ||
      options.actions.initializeGit ||
      hasModule(options.modules, "pre-commit"),
  );
}

async function updatePyproject(
  rootUri: vscode.Uri,
  options: ProjectOptions,
  addedModuleIds: ModuleId[],
): Promise<void> {
  const uri = vscode.Uri.joinPath(rootUri, "pyproject.toml");
  let content = await readText(uri);
  content = mergeTomlStringArrayInSection(
    content,
    "project",
    "dependencies",
    effectiveRuntimeDependencies(options),
  );
  content = mergeTomlStringArrayInSection(
    content,
    "dependency-groups",
    "dev",
    effectiveDevDependencies(options),
  );

  for (const moduleId of addedModuleIds) {
    const sections = moduleConfigSectionNames(moduleId);
    if (sections.length === 0) {
      continue;
    }
    const missingAll = sections.every(
      (section) => !content.includes(`[${section}]`),
    );
    if (missingAll) {
      content = insertBeforeBuildSystem(
        content,
        renderModuleToolConfig(options, moduleId),
      );
    }
  }

  await writeText(uri, content);
}

async function createModuleFiles(
  rootUri: vscode.Uri,
  options: ProjectOptions,
  addedModuleIds: ModuleId[],
): Promise<void> {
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
      await writeText(uri, renderPreCommitConfig());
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
    [hasModule(options.modules, "pytest"), [".pytest_cache/", ".coverage", "coverage.xml", "htmlcov/"]],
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

async function updateVscodeFiles(
  target: ProjectTarget,
  options: ProjectOptions,
  quarto: QuartoRuntime | undefined,
  gitRepositoryExists: boolean,
): Promise<void> {
  const vscodeUri = vscode.Uri.joinPath(target.projectUri, ".vscode");
  await vscode.workspace.fs.createDirectory(vscodeUri);

  const settingsUri = vscode.Uri.joinPath(vscodeUri, "settings.json");
  const desiredSettings = JSON.parse(
    renderVscodeSettings(target, options, quarto),
  ) as Record<string, unknown>;
  const currentSettings = await readJsonObject(settingsUri);
  await writeText(
    settingsUri,
    `${JSON.stringify(deepMerge(currentSettings, desiredSettings), null, 2)}\n`,
  );

  const extensionsUri = vscode.Uri.joinPath(vscodeUri, "extensions.json");
  const desiredExtensions = JSON.parse(
    renderVscodeExtensions(options),
  ) as { recommendations?: string[] };
  const currentExtensions = await readJsonObject(extensionsUri) as {
    recommendations?: string[];
  };
  const recommendations = unique([
    ...(currentExtensions.recommendations ?? []),
    ...(desiredExtensions.recommendations ?? []),
  ]);
  await writeText(
    extensionsUri,
    `${JSON.stringify({ ...currentExtensions, recommendations }, null, 2)}\n`,
  );
}

async function updateManifest(
  rootUri: vscode.Uri,
  previousManifest: ProjectManifest,
  options: ProjectOptions,
): Promise<void> {
  const updated: ProjectManifest = {
    ...previousManifest,
    profile: options.profile,
    modules: moduleIds(options.modules),
  };
  await writeText(
    vscode.Uri.joinPath(rootUri, ".python-project-creator.json"),
    `${JSON.stringify(updated, null, 2)}\n`,
  );
}


