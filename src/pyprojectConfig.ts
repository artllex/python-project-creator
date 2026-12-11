import type { ModuleId, ProjectOptions } from "./models";
import { hasModule } from "./moduleGraph";
import { pythonMinor, pythonRequirement } from "./naming";
import {
  effectiveRuntimeDependencies,
  effectiveDevDependencies,
} from "./projectDependencies";

export function renderPyproject(options: ProjectOptions): string {
  const runtimeDependencies = renderTomlArray(
    effectiveRuntimeDependencies(options),
  );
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
requires-python = "${pythonRequirement(options.pythonVersion)}"
dependencies = ${runtimeDependencies}

[dependency-groups]
dev = ${devDependencies}

${packageConfig}
${!poetry && effectiveRuntimeDependencies(options).some((req) => req.includes(" @ ")) ? "[tool.hatch.metadata]\nallow-direct-references = true\n" : ""}
${renderToolSections(options)}
[build-system]
requires = ["${buildRequires}"]
build-backend = "${buildBackend}"
`;
  const hatchEnv =
    options.projectManager === "hatch"
      ? '\n[tool.hatch.envs.default]\npath = ".venv"\nlocked = true\ninstaller = "uv"\nlocker = "uv"\ndependency-groups = ["dev"]\n'
      : "";
  return rendered + hatchEnv;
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
