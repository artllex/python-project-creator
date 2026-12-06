import { ModuleId, ProjectModuleDefinition } from "./models";

export function resolveModuleDependencies(
  requestedIds: readonly ModuleId[],
  modules: readonly ProjectModuleDefinition[],
): ProjectModuleDefinition[] {
  const byId = new Map(modules.map((module) => [module.id, module]));
  const resolved = new Set<ModuleId>();
  const visiting = new Set<ModuleId>();

  const visit = (id: ModuleId, path: readonly ModuleId[]): void => {
    if (resolved.has(id)) {
      return;
    }
    if (visiting.has(id)) {
      throw new Error(
        `Circular module dependency: ${[...path, id].join(" -> ")}`,
      );
    }

    const module = byId.get(id);
    if (!module) {
      throw new Error(`Module '${id}' was not found.`);
    }

    visiting.add(id);
    for (const dependencyId of module.requiresModules) {
      visit(dependencyId, [...path, id]);
    }
    visiting.delete(id);
    resolved.add(id);
  };

  for (const id of requestedIds) {
    visit(id, []);
  }

  if (resolved.has("pyspark-local") && resolved.has("spark-connect"))
    throw new Error(
      "Choose PySpark Local or Spark Connect Client, not both in one environment.",
    );
  return modules.filter((module) => resolved.has(module.id));
}

export function moduleIds(
  modules: readonly ProjectModuleDefinition[],
): ModuleId[] {
  return modules.map((module) => module.id);
}

export function hasModule(
  modules: readonly ProjectModuleDefinition[],
  id: ModuleId,
): boolean {
  return modules.some((module) => module.id === id);
}

export function newlyAddedModuleIds(
  previousIds: readonly ModuleId[],
  resolvedModules: readonly ProjectModuleDefinition[],
): ModuleId[] {
  const previous = new Set(previousIds);
  return moduleIds(resolvedModules).filter((id) => !previous.has(id));
}
