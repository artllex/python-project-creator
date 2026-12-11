import { integrationRequirements } from "./integrationRequirements";
import type { ProjectOptions, TemplateDefinition } from "./models";
import { dependencyName } from "./tomlDocument";
import { unique } from "./collections";
import { hasModule } from "./moduleGraph";

export function effectiveRuntimeDependencies(
  options: ProjectOptions,
): string[] {
  const values = [
    ...selectedTemplateRequirements(options.template),
    ...integrationRequirements(options.modules.map((module) => module.id)),
    ...options.modules.flatMap((module) => module.runtimeDependencies),
  ];
  const names = new Set<string | undefined>();
  return values.filter((value) => {
    const name = dependencyName(value);
    if (names.has(name)) return false;
    names.add(name);
    return true;
  });
}

export function effectiveDevDependencies(options: ProjectOptions): string[] {
  const values = [
    ...options.template.devDependencies,
    ...options.modules.flatMap((module) => module.devDependencies),
  ];
  if (
    hasModule(options.modules, "mypy") &&
    effectiveRuntimeDependencies(options).some(
      (req) => dependencyName(req) === "pandas",
    )
  ) {
    values.push("pandas-stubs", "types-python-dateutil");
  }
  return unique(values);
}

export function selectedTemplateRequirements(
  template: TemplateDefinition,
): string[] {
  return [
    ...(template.additionalRequirements ?? []).filter(
      (req) =>
        !template.runtimeDependencies.some(
          (base) =>
            base.includes(" @ ") &&
            dependencyName(base) === dependencyName(req) &&
            /^[A-Za-z0-9._-]+$/.test(req),
        ),
    ),
    ...template.runtimeDependencies.map((req) =>
      req === "tensorflow" && template.ai?.tensorflowGpu
        ? "tensorflow[and-cuda]"
        : req,
    ),
  ];
}
