import type { ProjectOptions } from "./models";
import { unique } from "./collections";
import { hasModule } from "./moduleGraph";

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
