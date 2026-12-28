import { writeTemplateExample } from "./templateExample";
import { planEditorFiles } from "./editorTasks";
import { writeModuleAssets } from "./moduleAssets";
import { workspaceAccess } from "./filePlan";
import { randomUUID } from "node:crypto";

import * as vscode from "vscode";

import { unique } from "./collections";
import { ProjectOptions, ProjectTarget, QuartoRuntime } from "./models";
import { hasModule } from "./moduleGraph";
import { createProjectTarget } from "./platform";
import { createProjectDocumentation } from "./projectDocumentation";
import { deleteIfExists, uriExists, writeText } from "./workspaceFs";
import {
  renderGitignore,
  renderManifest,
  renderPackageInit,
  renderPreCommitConfig,
  renderPyproject,
  renderPytestSmokeTest,
  renderPythonVersion,
  renderQuartoConfig,
  renderQuartoReport,
  renderReadme,
  renderVscodeExtensions,
  renderVscodeSettings,
} from "./render";

export function getPlannedProjectTarget(
  options: ProjectOptions,
): ProjectTarget {
  return createProjectTarget(
    vscode.Uri.joinPath(options.parentUri, options.projectName),
  );
}

export async function assertProjectTargetAvailable(
  target: ProjectTarget,
): Promise<void> {
  if (await uriExists(target.projectUri)) {
    throw new Error(
      `The target folder already exists: ${target.projectUri.fsPath}`,
    );
  }
}

export async function createProjectFiles(
  options: ProjectOptions,
  resolvedPythonVersion: string,
  quarto: QuartoRuntime | undefined,
): Promise<ProjectTarget> {
  const target = getPlannedProjectTarget(options);
  await assertProjectTargetAvailable(target);

  const stagingUri = vscode.Uri.joinPath(
    options.parentUri,
    `.python-project-creator-${randomUUID()}`,
  );

  try {
    await writeProject(
      stagingUri,
      options,
      target,
      resolvedPythonVersion,
      quarto,
    );
    await vscode.workspace.fs.rename(stagingUri, target.projectUri, {
      overwrite: false,
    });
    return target;
  } catch (error: unknown) {
    await deleteIfExists(stagingUri);
    throw error;
  }
}

async function writeProject(
  rootUri: vscode.Uri,
  options: ProjectOptions,
  target: ProjectTarget,
  resolvedPythonVersion: string,
  quarto: QuartoRuntime | undefined,
): Promise<void> {
  const packageUri = vscode.Uri.joinPath(rootUri, "src", options.packageName);
  const vscodeUri = vscode.Uri.joinPath(rootUri, ".vscode");

  await vscode.workspace.fs.createDirectory(packageUri);
  await vscode.workspace.fs.createDirectory(vscodeUri);

  const folders = unique([
    ...options.template.folders,
    ...options.modules.flatMap((module) => module.folders),
  ]);
  for (const folder of folders) {
    validateRelativeFolder(folder);
    const folderUri = vscode.Uri.joinPath(rootUri, ...folder.split("/"));
    await vscode.workspace.fs.createDirectory(folderUri);
    await writeText(vscode.Uri.joinPath(folderUri, ".gitkeep"), "");
  }

  const writes = [
    writeText(
      vscode.Uri.joinPath(rootUri, "README.md"),
      renderReadme(options, resolvedPythonVersion),
    ),
    writeText(
      vscode.Uri.joinPath(rootUri, ".gitignore"),
      renderGitignore(options),
    ),
    writeText(
      vscode.Uri.joinPath(rootUri, "pyproject.toml"),
      renderPyproject(options),
    ),
    ...(options.localEnvironment === false
      ? []
      : [
          writeText(
            vscode.Uri.joinPath(rootUri, ".python-version"),
            renderPythonVersion(resolvedPythonVersion),
          ),
        ]),
    writeText(
      vscode.Uri.joinPath(rootUri, ".python-project-creator.json"),
      renderManifest(options, resolvedPythonVersion),
    ),
    writeText(
      vscode.Uri.joinPath(packageUri, "__init__.py"),
      renderPackageInit(options),
    ),
    writeText(
      vscode.Uri.joinPath(vscodeUri, "settings.json"),
      renderVscodeSettings(target, options, quarto),
    ),
    writeText(
      vscode.Uri.joinPath(vscodeUri, "extensions.json"),
      renderVscodeExtensions(options),
    ),
  ];

  if (hasModule(options.modules, "pytest")) {
    const testsUri = vscode.Uri.joinPath(rootUri, "tests");
    await vscode.workspace.fs.createDirectory(testsUri);
    writes.push(
      writeText(
        vscode.Uri.joinPath(testsUri, "test_smoke.py"),
        renderPytestSmokeTest(options),
      ),
    );
  }

  if (hasModule(options.modules, "pre-commit")) {
    writes.push(
      writeText(
        vscode.Uri.joinPath(rootUri, ".pre-commit-config.yaml"),
        renderPreCommitConfig(options.projectManager ?? "poetry", target),
      ),
    );
  }

  if (hasModule(options.modules, "quarto")) {
    const reportsUri = vscode.Uri.joinPath(rootUri, "reports");
    await vscode.workspace.fs.createDirectory(reportsUri);
    writes.push(
      writeText(
        vscode.Uri.joinPath(rootUri, "_quarto.yml"),
        renderQuartoConfig(),
      ),
      writeText(
        vscode.Uri.joinPath(reportsUri, "index.qmd"),
        renderQuartoReport(options),
      ),
    );
  }

  await Promise.all(writes);
  await planEditorFiles(
    { ...target, projectUri: rootUri },
    options,
    workspaceAccess,
  );
  await writeModuleAssets(rootUri, options, workspaceAccess);
  await writeTemplateExample(rootUri, options, workspaceAccess);
  await createProjectDocumentation(
    rootUri,
    options,
    options.actions.initializeGit || hasModule(options.modules, "pre-commit"),
  );
}

function validateRelativeFolder(folder: string): void {
  const normalized = folder.replaceAll("\\", "/");
  if (
    normalized.startsWith("/") ||
    normalized.includes("../") ||
    normalized === ".." ||
    normalized.trim() === ""
  ) {
    throw new Error(`Unsafe folder path in template or module: ${folder}`);
  }
}
