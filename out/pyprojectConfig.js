"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderPyproject = renderPyproject;
exports.renderToolSections = renderToolSections;
exports.renderModuleToolConfig = renderModuleToolConfig;
const moduleGraph_1 = require("./moduleGraph");
const naming_1 = require("./naming");
const projectDependencies_1 = require("./projectDependencies");
function renderPyproject(options) {
    const runtimeDependencies = renderTomlArray((0, projectDependencies_1.effectiveRuntimeDependencies)(options));
    const devDependencies = renderTomlArray((0, projectDependencies_1.effectiveDevDependencies)(options));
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
${!poetry && (0, projectDependencies_1.effectiveRuntimeDependencies)(options).some((req) => req.includes(" @ ")) ? "[tool.hatch.metadata]\nallow-direct-references = true\n" : ""}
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
//# sourceMappingURL=pyprojectConfig.js.map