"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.effectiveDevDependencies = exports.effectiveRuntimeDependencies = exports.renderVscodeExtensions = exports.renderVscodeSettings = exports.renderModuleToolConfig = exports.renderToolSections = exports.renderPyproject = void 0;
exports.renderReadme = renderReadme;
exports.renderGitignore = renderGitignore;
exports.renderPackageInit = renderPackageInit;
exports.renderPythonVersion = renderPythonVersion;
exports.renderManifest = renderManifest;
exports.renderQuartoConfig = renderQuartoConfig;
exports.renderQuartoReport = renderQuartoReport;
exports.renderPytestSmokeTest = renderPytestSmokeTest;
exports.renderPreCommitConfig = renderPreCommitConfig;
exports.moduleConfigSectionNames = moduleConfigSectionNames;
const managerPolicy_1 = require("./managerPolicy");
const moduleGraph_1 = require("./moduleGraph");
function renderReadme(options, resolvedPythonVersion) {
    if (options.localEnvironment === false)
        return `# ${options.projectName}

Databricks workspace project. Select workspace compute in the Databricks extension.

No local Python environment was created. Dependencies are declared in pyproject.toml; they have not been installed in Databricks. Configure job/environment dependencies before running your code.

Python compatibility in pyproject.toml is a package requirement, not a selected Databricks Runtime.
`;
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
    if ((0, moduleGraph_1.hasModule)(options.modules, "databricks"))
        entries.push("", "# Databricks local state", ".databricks/");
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
var pyprojectConfig_1 = require("./pyprojectConfig");
Object.defineProperty(exports, "renderPyproject", { enumerable: true, get: function () { return pyprojectConfig_1.renderPyproject; } });
Object.defineProperty(exports, "renderToolSections", { enumerable: true, get: function () { return pyprojectConfig_1.renderToolSections; } });
Object.defineProperty(exports, "renderModuleToolConfig", { enumerable: true, get: function () { return pyprojectConfig_1.renderModuleToolConfig; } });
function renderPackageInit(options) {
    return `"""${options.packageName} package."""\n`;
}
function renderPythonVersion(resolvedPythonVersion) {
    return `${resolvedPythonVersion}\n`;
}
function renderManifest(options, resolvedPythonVersion) {
    const manifest = {
        schemaVersion: 1,
        localEnvironment: options.localEnvironment,
        editor: options.editor,
        projectManager: options.localEnvironment === false
            ? undefined
            : (options.projectManager ?? "poetry"),
        pythonProvider: options.localEnvironment === false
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
        modules: (0, moduleGraph_1.moduleIds)(options.modules),
        pythonRequested: options.pythonVersion,
        pythonResolved: resolvedPythonVersion,
    };
    return `${JSON.stringify(manifest, null, 2)}\n`;
}
var vscodeConfig_1 = require("./vscodeConfig");
Object.defineProperty(exports, "renderVscodeSettings", { enumerable: true, get: function () { return vscodeConfig_1.renderVscodeSettings; } });
Object.defineProperty(exports, "renderVscodeExtensions", { enumerable: true, get: function () { return vscodeConfig_1.renderVscodeExtensions; } });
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
var projectDependencies_1 = require("./projectDependencies");
Object.defineProperty(exports, "effectiveRuntimeDependencies", { enumerable: true, get: function () { return projectDependencies_1.effectiveRuntimeDependencies; } });
Object.defineProperty(exports, "effectiveDevDependencies", { enumerable: true, get: function () { return projectDependencies_1.effectiveDevDependencies; } });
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
function escapeYaml(value) {
    return value.replaceAll('"', '\\"');
}
//# sourceMappingURL=render.js.map