import {
  runPrefix,
  managerLabel,
  installCommand,
  environmentFolder,
} from "./managerPolicy";
import {
  ModuleId,
  ProjectManifest,
  ProjectOptions,
  ProjectTarget,
} from "./models";

import { hasModule, moduleIds } from "./moduleGraph";

export function renderReadme(
  options: ProjectOptions,
  resolvedPythonVersion: string,
): string {
  if (options.localEnvironment === false)
    return `# ${options.projectName}

Databricks workspace project. Select workspace compute in the Databricks extension.

No local Python environment was created. Dependencies are declared in pyproject.toml; they have not been installed in Databricks. Configure job/environment dependencies before running your code.

Python compatibility in pyproject.toml is a package requirement, not a selected Databricks Runtime.
`;
  const requestNote =
    options.pythonVersion === resolvedPythonVersion
      ? resolvedPythonVersion
      : `${resolvedPythonVersion} (requested ${options.pythonVersion})`;
  const moduleList = options.modules.length
    ? options.modules.map((module) => `- ${module.label}`).join("\n")
    : "No optional modules selected.";
  const manager = options.projectManager ?? "poetry";
  const run = runPrefix(manager);
  const optionalCommands: string[] = [];

  if (hasModule(options.modules, "pytest")) {
    optionalCommands.push(`${run} pytest`);
  }
  if (hasModule(options.modules, "ruff")) {
    optionalCommands.push(`${run} ruff check .`, `${run} ruff format .`);
  }
  if (hasModule(options.modules, "mypy")) {
    optionalCommands.push(`${run} mypy src/${options.packageName}`);
  }
  if (hasModule(options.modules, "quarto")) {
    optionalCommands.push("quarto render");
  }

  const commands = optionalCommands.length
    ? `\n## Useful commands:\n\n${optionalCommands.join("\n")}\n`
    : "";

  return `# ${options.projectName}

${options.template.description}

## Environment

- Python: ${requestNote}
- Python manager: ${options.pythonProvider ?? "uv"}
- Dependency and environment manager: ${manager}
- Template: ${options.template.label}
- Development profile: ${options.profile}

## Modules

${moduleList}

## Setup

Install or synchronise the project and its dependencies:

${installCommand(manager)}


# Documentation

## Project guides

Guides for ${managerLabel(manager)}, VS Code and selected modules:
docs/guides/README.md
${commands}`;
}

export function renderGitignore(options: ProjectOptions): string {
  const entries = [
    "# Python",
    "__pycache__/",
    "*.py[cod]",
    "",
    "# Virtual environments",
    ".venv/",
    ".conda/",
    ".pdm-python",
    "",
    "# Build artifacts",
    "build/",
    "dist/",
    "*.egg-info/",
    "",
    "# Environment variables",
    ".env",
    ".env.*",
    "!.env.example",
  ];

  if (hasModule(options.modules, "databricks"))
    entries.push("", "# Databricks local state", ".databricks/");

  if (hasModule(options.modules, "pytest")) {
    entries.push(
      "",
      "# Tests and coverage",
      ".pytest_cache/",
      ".coverage",
      "coverage.xml",
      "htmlcov/",
    );
  }
  if (hasModule(options.modules, "mypy")) {
    entries.push("", "# mypy", ".mypy_cache/");
  }
  if (hasModule(options.modules, "ruff")) {
    entries.push("", "# Ruff", ".ruff_cache/");
  }
  if (hasModule(options.modules, "jupyter")) {
    entries.push("", "# Jupyter", ".ipynb_checkpoints/");
  }
  if (hasModule(options.modules, "quarto")) {
    entries.push("", "# Quarto", ".quarto/", "_output/");
  }

  entries.push(
    "",
    "# Local operating-system files",
    ".DS_Store",
    "Thumbs.db",
    "",
  );
  return entries.join("\n");
}

export {
  renderPyproject,
  renderToolSections,
  renderModuleToolConfig,
} from "./pyprojectConfig";

export function renderPackageInit(options: ProjectOptions): string {
  return `"""${options.packageName} package."""\n`;
}

export function renderPythonVersion(resolvedPythonVersion: string): string {
  return `${resolvedPythonVersion}\n`;
}

export function renderManifest(
  options: ProjectOptions,
  resolvedPythonVersion: string,
): string {
  const manifest: ProjectManifest = {
    schemaVersion: 1,
    localEnvironment: options.localEnvironment,
    editor: options.editor,
    projectManager:
      options.localEnvironment === false
        ? undefined
        : (options.projectManager ?? "poetry"),
    pythonProvider:
      options.localEnvironment === false
        ? undefined
        : (options.pythonProvider ?? "uv"),
    pythonExecutable: options.pythonExecutable,
    projectName: options.projectName,
    packageName: options.packageName,
    additionalRequirements: options.template.additionalRequirements,
    ai: options.template.ai,
    templateLibraries: options.template.selectedLibraryIds,
    presetVariantId: options.template.presetVariantId,
    templateExample: options.actions.generateExample ?? false,
    templateId: options.template.id,
    templateLabel: options.template.label,
    profile: options.profile,
    modules: moduleIds(options.modules),
    pythonRequested: options.pythonVersion,
    pythonResolved: resolvedPythonVersion,
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export { renderVscodeSettings, renderVscodeExtensions } from "./vscodeConfig";

export function renderQuartoConfig(): string {
  return `project:
  type: default
  output-dir: _output
  render:
    - reports/*.qmd
  execute-dir: project

format:
  html:
    toc: true
    code-fold: true

execute:
  echo: true
  warning: false
`;
}

export function renderQuartoReport(options: ProjectOptions): string {
  return `---
title: "${escapeYaml(options.projectName)}"
format: html
---

## Environment

\`\`\`{python}
import sys

print(sys.version)
print(sys.executable)
\`\`\`

## Analysis

Start the report here.
`;
}

export function renderPytestSmokeTest(options: ProjectOptions): string {
  return `from ${options.packageName} import __name__ as package_name


def test_package_imports() -> None:
    assert package_name == "${options.packageName}"
`;
}

export function renderPreCommitConfig(
  manager: import("./models").ProjectManager,
  target: ProjectTarget,
): string {
  const folder = environmentFolder(manager);
  const interpreter =
    target.kind === "wsl"
      ? folder + "/bin/python"
      : folder + (manager === "conda" ? "/python.exe" : "/Scripts/python.exe");
  const prefix =
    manager === "conda"
      ? target.kind === "wsl"
        ? ".conda/bin/ruff"
        : ".conda/Library/bin/ruff.exe"
      : interpreter + " -s -m ruff";
  return `repos:
  - repo: local
    hooks:
      - id: ruff-check
        name: Ruff check
        entry: ${prefix} check --fix
        language: system
        types: [python]
      - id: ruff-format
        name: Ruff format
        entry: ${prefix} format
        language: system
        types: [python]
`;
}

export {
  effectiveRuntimeDependencies,
  effectiveDevDependencies,
} from "./projectDependencies";

export function moduleConfigSectionNames(moduleId: ModuleId): string[] {
  switch (moduleId) {
    case "ruff":
      return ["tool.ruff", "tool.ruff.lint"];
    case "pytest":
      return ["tool.pytest.ini_options"];
    case "mypy":
      return ["tool.mypy"];
    default:
      return [];
  }
}

function escapeYaml(value: string): string {
  return value.replaceAll('"', '\\"');
}
