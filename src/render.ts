import { runPrefix, managerLabel } from "./managerPolicy";
import {
  ModuleId,
  ProjectManifest,
  ProjectOptions,
  ProjectTarget,
  QuartoRuntime,
} from "./models";

import { unique } from "./collections";
import { hasModule, moduleIds } from "./moduleGraph";
import { pythonMinor, pythonRequirement } from "./naming";
import { quartoBinDirectory } from "./quartoRuntime";
import { recommendedExtensionIds } from "./vscodeExtensions";

export function renderReadme(
  options: ProjectOptions,
  resolvedPythonVersion: string,
): string {
  const requestNote =
    options.pythonVersion === resolvedPythonVersion
      ? resolvedPythonVersion
      : `${resolvedPythonVersion} (requested ${options.pythonVersion})`;
  const moduleList = options.modules.length
    ? options.modules.map((module) => `- ${module.label}`).join("\n")
    : "No optional modules selected.";
  const optionalCommands: string[] = [];

  if (hasModule(options.modules, "pytest")) {
    optionalCommands.push("poetry run pytest");
  }
  if (hasModule(options.modules, "ruff")) {
    optionalCommands.push(
      "poetry run ruff check .",
      "poetry run ruff format .",
    );
  }
  if (hasModule(options.modules, "mypy")) {
    optionalCommands.push(`poetry run mypy src/${options.packageName}`);
  }
  if (hasModule(options.modules, "quarto")) {
    optionalCommands.push("quarto render");
  }

  const manager = options.projectManager ?? "poetry";
  const commands = optionalCommands.length
    ? `\n## Useful commands:\n\n${optionalCommands.map((command) => command.replaceAll("poetry run", runPrefix(manager))).join("\n")}\n`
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

${{ uv: "uv sync", poetry: "poetry install", pdm: "pdm sync -G :all", hatch: "hatch env lock default\nhatch dep sync\nhatch run python -m pip install --no-deps --editable .", conda: "conda env update --prefix .conda --file environment.yml\nconda run --no-capture-output --prefix .conda python -m pip install --no-deps --editable ." }[manager]}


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
  ];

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

export function renderPyproject(options: ProjectOptions): string {
  const runtimeDependencies = renderTomlArray(
    effectiveRuntimeDependencies(options),
  );
  const devDependencies = renderTomlArray(effectiveDevDependencies(options));

  const rendered = `[project]
name = "${options.projectName}"
version = "0.1.0"
description = "${escapeToml(options.template.description)}"
readme = "README.md"
requires-python = "${pythonRequirement(options.pythonVersion)}"
dependencies = ${runtimeDependencies}

[dependency-groups]
dev = ${devDependencies}

[tool.poetry]
packages = [
  { include = "${options.packageName}", from = "src" }
]
${renderToolSections(options)}
[build-system]
requires = ["poetry-core>=2.0,<3.0"]
build-backend = "poetry.core.masonry.api"
`;
  const portable = rendered
    .replace(
      /\[tool\.poetry\][\s\S]*?\n\]/,
      '[tool.hatch.build.targets.wheel]\npackages = ["src/' +
        options.packageName +
        '"]',
    )
    .replace('requires = ["poetry-core>=2.0,<3.0"]', 'requires = ["hatchling"]')
    .replace(
      'build-backend = "poetry.core.masonry.api"',
      'build-backend = "hatchling.build"',
    );
  const hatchEnv =
    options.projectManager === "hatch"
      ? '\n[tool.hatch.envs.default]\npath = ".venv"\nlocked = true\ninstaller = "uv"\nlocker = "uv"\ndependency-groups = ["dev"]\n'
      : "";
  return (options.projectManager ?? "poetry") === "poetry"
    ? rendered
    : portable + hatchEnv;
}

export function renderToolSections(options: ProjectOptions): string {
  const sections = (["ruff", "pytest", "mypy"] as ModuleId[])
    .filter((moduleId) => hasModule(options.modules, moduleId))
    .map((moduleId) => renderModuleToolConfig(options, moduleId))
    .filter(Boolean);
  return sections.length ? `\n${sections.join("\n")}\n` : "\n";
}

export function renderModuleToolConfig(
  options: ProjectOptions,
  moduleId: ModuleId,
): string {
  const minor = pythonMinor(options.pythonVersion);
  switch (moduleId) {
    case "ruff":
      return `[tool.ruff]
line-length = 79
target-version = "py${minor.replace(".", "")}"

[tool.ruff.lint]
select = ["E", "F", "I", "UP", "B"]
`;
    case "pytest":
      return `[tool.pytest.ini_options]
addopts = "-q --cov=${options.packageName} --cov-report=term-missing"
testpaths = ["tests"]
`;
    case "mypy":
      return `[tool.mypy]
python_version = "${minor}"
mypy_path = ["src"]
ignore_missing_imports = true
warn_unused_ignores = true
warn_redundant_casts = true
warn_return_any = true
warn_unreachable = true
no_implicit_optional = true
check_untyped_defs = true
pretty = true
show_error_codes = true
`;
    default:
      return "";
  }
}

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
    projectManager: options.projectManager ?? "poetry",
    pythonProvider: options.pythonProvider ?? "uv",
    pythonExecutable: options.pythonExecutable,
    projectName: options.projectName,
    packageName: options.packageName,
    templateId: options.template.id,
    templateLabel: options.template.label,
    profile: options.profile,
    modules: moduleIds(options.modules),
    pythonRequested: options.pythonVersion,
    pythonResolved: resolvedPythonVersion,
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export function renderVscodeSettings(
  target: ProjectTarget,
  options: ProjectOptions,
  quarto: QuartoRuntime | undefined,
): string {
  const interpreterPath =
    options.projectManager === "conda"
      ? "${workspaceFolder}/.conda"
      : "${workspaceFolder}/.venv";
  const settings: Record<string, unknown> = {
    "python.defaultInterpreterPath": interpreterPath,
    "python-envs.workspaceSearchPaths": [
      options.projectManager === "conda" ? "./.conda" : "./.venv",
    ],
  };

  if (options.projectManager === "conda" && options.condaExecutable)
    settings["python.condaPath"] = options.condaExecutable;

  if (hasModule(options.modules, "ruff")) {
    settings["[python]"] = {
      "editor.defaultFormatter": "charliermarsh.ruff",
      "editor.formatOnSave": true,
      "editor.codeActionsOnSave": {
        "source.fixAll.ruff": "explicit",
        "source.organizeImports.ruff": "explicit",
      },
    };
  }

  if (hasModule(options.modules, "quarto")) {
    if (quarto) settings["quarto.path"] = quarto.executable;
    const binDir = quartoBinDirectory(quarto);
    if (target.kind === "windows") {
      settings["terminal.integrated.env.windows"] = {
        QUARTO_PYTHON:
          options.projectManager === "conda"
            ? "${workspaceFolder}\\.conda\\python.exe"
            : "${workspaceFolder}\\.venv\\Scripts\\python.exe",
        ...(binDir ? { PATH: `${binDir};${"${env:PATH}"}` } : {}),
      };
    } else {
      settings["terminal.integrated.env.linux"] = {
        QUARTO_PYTHON:
          options.projectManager === "conda"
            ? "${workspaceFolder}/.conda/bin/python"
            : "${workspaceFolder}/.venv/bin/python",
        ...(binDir ? { PATH: `${binDir}:${"${env:PATH}"}` } : {}),
      };
    }
  }

  return `${JSON.stringify(settings, null, 2)}\n`;
}

export function renderVscodeExtensions(options: ProjectOptions): string {
  return `${JSON.stringify(
    { recommendations: recommendedExtensionIds(options) },
    null,
    2,
  )}\n`;
}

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
  manager: import("./models").ProjectManager = "poetry",
  target?: ProjectTarget,
): string {
  const folder = manager === "conda" ? ".conda" : ".venv";
  const interpreter =
    target?.kind === "wsl"
      ? folder + "/bin/python"
      : folder + (manager === "conda" ? "/python.exe" : "/Scripts/python.exe");
  const prefix = target
    ? manager === "conda"
      ? target.kind === "wsl"
        ? ".conda/bin/ruff"
        : ".conda/Library/bin/ruff.exe"
      : interpreter + " -s -m ruff"
    : runPrefix(manager) + " ruff";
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

export function effectiveRuntimeDependencies(
  options: ProjectOptions,
): string[] {
  return unique([
    ...options.template.runtimeDependencies,
    ...options.modules.flatMap((module) => module.runtimeDependencies),
  ]);
}

export function effectiveDevDependencies(options: ProjectOptions): string[] {
  const values = [
    ...options.template.devDependencies,
    ...options.modules.flatMap((module) => module.devDependencies),
  ];
  if (
    hasModule(options.modules, "mypy") &&
    effectiveRuntimeDependencies(options).includes("pandas")
  ) {
    values.push("pandas-stubs", "types-python-dateutil");
  }
  return unique(values);
}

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

function renderTomlArray(values: string[]): string {
  if (values.length === 0) {
    return "[]";
  }
  return `[\n${values
    .map((value) => `  "${escapeToml(value)}",`)
    .join("\n")}\n]`;
}

function escapeToml(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}

function escapeYaml(value: string): string {
  return value.replaceAll('"', '\\"');
}
