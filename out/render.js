"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderReadme = renderReadme;
exports.renderGitignore = renderGitignore;
exports.renderPyproject = renderPyproject;
exports.renderToolSections = renderToolSections;
exports.renderModuleToolConfig = renderModuleToolConfig;
exports.renderPackageInit = renderPackageInit;
exports.renderPythonVersion = renderPythonVersion;
exports.renderManifest = renderManifest;
exports.renderVscodeSettings = renderVscodeSettings;
exports.renderVscodeExtensions = renderVscodeExtensions;
exports.renderQuartoConfig = renderQuartoConfig;
exports.renderQuartoReport = renderQuartoReport;
exports.renderPytestSmokeTest = renderPytestSmokeTest;
exports.renderPreCommitConfig = renderPreCommitConfig;
exports.effectiveRuntimeDependencies = effectiveRuntimeDependencies;
exports.effectiveDevDependencies = effectiveDevDependencies;
exports.moduleConfigSectionNames = moduleConfigSectionNames;
const managerPolicy_1 = require("./managerPolicy");
const collections_1 = require("./collections");
const moduleGraph_1 = require("./moduleGraph");
const naming_1 = require("./naming");
const quartoRuntime_1 = require("./quartoRuntime");
const vscodeExtensions_1 = require("./vscodeExtensions");
function renderReadme(options, resolvedPythonVersion) {
    const requestNote = options.pythonVersion === resolvedPythonVersion
        ? resolvedPythonVersion
        : `${resolvedPythonVersion} (requested ${options.pythonVersion})`;
    const moduleList = options.modules.length
        ? options.modules.map((module) => `- ${module.label}`).join("\n")
        : "No optional modules selected.";
    const manager = options.projectManager ?? "poetry";
    const run = (0, managerPolicy_1.runPrefix)(manager);
    const optionalCommands = [];
    if ((0, moduleGraph_1.hasModule)(options.modules, "pytest")) {
        optionalCommands.push(`${run} pytest`);
    }
    if ((0, moduleGraph_1.hasModule)(options.modules, "ruff")) {
        optionalCommands.push(`${run} ruff check .`, `${run} ruff format .`);
    }
    if ((0, moduleGraph_1.hasModule)(options.modules, "mypy")) {
        optionalCommands.push(`${run} mypy src/${options.packageName}`);
    }
    if ((0, moduleGraph_1.hasModule)(options.modules, "quarto")) {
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

${(0, managerPolicy_1.installCommand)(manager)}


# Documentation

## Project guides

Guides for ${(0, managerPolicy_1.managerLabel)(manager)}, VS Code and selected modules:
docs/guides/README.md
${commands}`;
}
function renderGitignore(options) {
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
    if ((0, moduleGraph_1.hasModule)(options.modules, "pytest")) {
        entries.push("", "# Tests and coverage", ".pytest_cache/", ".coverage", "coverage.xml", "htmlcov/");
    }
    if ((0, moduleGraph_1.hasModule)(options.modules, "mypy")) {
        entries.push("", "# mypy", ".mypy_cache/");
    }
    if ((0, moduleGraph_1.hasModule)(options.modules, "ruff")) {
        entries.push("", "# Ruff", ".ruff_cache/");
    }
    if ((0, moduleGraph_1.hasModule)(options.modules, "jupyter")) {
        entries.push("", "# Jupyter", ".ipynb_checkpoints/");
    }
    if ((0, moduleGraph_1.hasModule)(options.modules, "quarto")) {
        entries.push("", "# Quarto", ".quarto/", "_output/");
    }
    entries.push("", "# Local operating-system files", ".DS_Store", "Thumbs.db", "");
    return entries.join("\n");
}
function renderPyproject(options) {
    const runtimeDependencies = renderTomlArray(effectiveRuntimeDependencies(options));
    const devDependencies = renderTomlArray(effectiveDevDependencies(options));
    const poetry = (options.projectManager ?? "poetry") === "poetry";
    const packageConfig = poetry
        ? `[tool.poetry]\npackages = [\n  { include = "${options.packageName}", from = "src" }\n]`
        : `[tool.hatch.build.targets.wheel]\npackages = ["src/${options.packageName}"]`;
    const buildRequires = poetry ? "poetry-core>=2.0,<3.0" : "hatchling";
    const buildBackend = poetry ? "poetry.core.masonry.api" : "hatchling.build";
    const rendered = `[project]
name = "${options.projectName}"
version = "0.1.0"
description = "${escapeToml(options.template.description)}"
readme = "README.md"
requires-python = "${(0, naming_1.pythonRequirement)(options.pythonVersion)}"
dependencies = ${runtimeDependencies}

[dependency-groups]
dev = ${devDependencies}

${packageConfig}
${renderToolSections(options)}
[build-system]
requires = ["${buildRequires}"]
build-backend = "${buildBackend}"
`;
    const hatchEnv = options.projectManager === "hatch"
        ? '\n[tool.hatch.envs.default]\npath = ".venv"\nlocked = true\ninstaller = "uv"\nlocker = "uv"\ndependency-groups = ["dev"]\n'
        : "";
    return rendered + hatchEnv;
}
function renderToolSections(options) {
    const sections = ["ruff", "pytest", "mypy"]
        .filter((moduleId) => (0, moduleGraph_1.hasModule)(options.modules, moduleId))
        .map((moduleId) => renderModuleToolConfig(options, moduleId))
        .filter(Boolean);
    return sections.length ? `\n${sections.join("\n")}\n` : "\n";
}
function renderModuleToolConfig(options, moduleId) {
    const minor = (0, naming_1.pythonMinor)(options.pythonVersion);
    switch (moduleId) {
        case "ruff":
            return `[tool.ruff]
line-length = 79
extend-exclude = [".conda"]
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
function renderPackageInit(options) {
    return `"""${options.packageName} package."""\n`;
}
function renderPythonVersion(resolvedPythonVersion) {
    return `${resolvedPythonVersion}\n`;
}
function renderManifest(options, resolvedPythonVersion) {
    const manifest = {
        schemaVersion: 1,
        projectManager: options.projectManager ?? "poetry",
        pythonProvider: options.pythonProvider ?? "uv",
        pythonExecutable: options.pythonExecutable,
        projectName: options.projectName,
        packageName: options.packageName,
        templateId: options.template.id,
        templateLabel: options.template.label,
        profile: options.profile,
        modules: (0, moduleGraph_1.moduleIds)(options.modules),
        pythonRequested: options.pythonVersion,
        pythonResolved: resolvedPythonVersion,
    };
    return `${JSON.stringify(manifest, null, 2)}\n`;
}
function renderVscodeSettings(target, options, quarto) {
    const interpreterPath = options.projectManager === "conda"
        ? "${workspaceFolder}/.conda"
        : "${workspaceFolder}/.venv";
    const settings = {
        "python.defaultInterpreterPath": interpreterPath +
            (target.kind === "wsl"
                ? "/bin/python"
                : options.projectManager === "conda"
                    ? "/python.exe"
                    : "/Scripts/python.exe"),
        "python-envs.workspaceSearchPaths": [
            options.projectManager === "conda" ? "./.conda" : "./.venv",
        ],
    };
    if (options.javaHome)
        settings[target.kind === "windows"
            ? "terminal.integrated.env.windows"
            : "terminal.integrated.env.linux"] = { JAVA_HOME: options.javaHome };
    if (options.projectManager === "conda" && options.condaExecutable)
        settings["python.condaPath"] = options.condaExecutable;
    if ((0, moduleGraph_1.hasModule)(options.modules, "ruff")) {
        settings["ruff.interpreter"] = [
            interpreterPath +
                (target.kind === "wsl"
                    ? "/bin/python"
                    : options.projectManager === "conda"
                        ? "/python.exe"
                        : "/Scripts/python.exe"),
        ];
        settings["[python]"] = {
            "editor.defaultFormatter": "charliermarsh.ruff",
            "editor.formatOnSave": true,
            "editor.codeActionsOnSave": {
                "source.fixAll.ruff": "explicit",
                "source.organizeImports.ruff": "explicit",
            },
        };
    }
    if ((0, moduleGraph_1.hasModule)(options.modules, "quarto")) {
        if (quarto)
            settings["quarto.path"] = quarto.executable;
        const binDir = (0, quartoRuntime_1.quartoBinDirectory)(quarto);
        if (target.kind === "windows") {
            settings["terminal.integrated.env.windows"] = {
                ...(options.javaHome ? { JAVA_HOME: options.javaHome } : {}),
                QUARTO_PYTHON: options.projectManager === "conda"
                    ? "${workspaceFolder}\\.conda\\python.exe"
                    : "${workspaceFolder}\\.venv\\Scripts\\python.exe",
                ...(binDir ? { PATH: `${binDir};${"${env:PATH}"}` } : {}),
            };
        }
        else {
            settings["terminal.integrated.env.linux"] = {
                ...(options.javaHome ? { JAVA_HOME: options.javaHome } : {}),
                QUARTO_PYTHON: options.projectManager === "conda"
                    ? "${workspaceFolder}/.conda/bin/python"
                    : "${workspaceFolder}/.venv/bin/python",
                ...(binDir ? { PATH: `${binDir}:${"${env:PATH}"}` } : {}),
            };
        }
    }
    return `${JSON.stringify(settings, null, 2)}\n`;
}
function renderVscodeExtensions(options) {
    return `${JSON.stringify({ recommendations: (0, vscodeExtensions_1.recommendedExtensionIds)(options) }, null, 2)}\n`;
}
function renderQuartoConfig() {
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
function renderQuartoReport(options) {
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
function renderPytestSmokeTest(options) {
    return `from ${options.packageName} import __name__ as package_name


def test_package_imports() -> None:
    assert package_name == "${options.packageName}"
`;
}
function renderPreCommitConfig(manager, target) {
    const folder = (0, managerPolicy_1.environmentFolder)(manager);
    const interpreter = target.kind === "wsl"
        ? folder + "/bin/python"
        : folder + (manager === "conda" ? "/python.exe" : "/Scripts/python.exe");
    const prefix = manager === "conda"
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
function effectiveRuntimeDependencies(options) {
    return (0, collections_1.unique)([
        ...options.template.runtimeDependencies,
        ...options.modules.flatMap((module) => module.runtimeDependencies),
    ]);
}
function effectiveDevDependencies(options) {
    const values = [
        ...options.template.devDependencies,
        ...options.modules.flatMap((module) => module.devDependencies),
    ];
    if ((0, moduleGraph_1.hasModule)(options.modules, "mypy") &&
        effectiveRuntimeDependencies(options).includes("pandas")) {
        values.push("pandas-stubs", "types-python-dateutil");
    }
    return (0, collections_1.unique)(values);
}
function moduleConfigSectionNames(moduleId) {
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
function renderTomlArray(values) {
    if (values.length === 0) {
        return "[]";
    }
    return `[\n${values
        .map((value) => `  "${escapeToml(value)}",`)
        .join("\n")}\n]`;
}
function escapeToml(value) {
    return value.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}
function escapeYaml(value) {
    return value.replaceAll('"', '\\"');
}
//# sourceMappingURL=render.js.map