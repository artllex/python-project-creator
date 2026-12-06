"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveModuleDependencies = resolveModuleDependencies;
exports.moduleIds = moduleIds;
exports.hasModule = hasModule;
exports.newlyAddedModuleIds = newlyAddedModuleIds;
function resolveModuleDependencies(requestedIds, modules) {
    const byId = new Map(modules.map((module) => [module.id, module]));
    const resolved = new Set();
    const visiting = new Set();
    const visit = (id, path) => {
        if (resolved.has(id)) {
            return;
        }
        if (visiting.has(id)) {
            throw new Error(`Circular module dependency: ${[...path, id].join(" -> ")}`);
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
        throw new Error("Choose PySpark Local or Spark Connect Client, not both in one environment.");
    return modules.filter((module) => resolved.has(module.id));
}
function moduleIds(modules) {
    return modules.map((module) => module.id);
}
function hasModule(modules, id) {
    return modules.some((module) => module.id === id);
}
function newlyAddedModuleIds(previousIds, resolvedModules) {
    const previous = new Set(previousIds);
    return moduleIds(resolvedModules).filter((id) => !previous.has(id));
}
//# sourceMappingURL=moduleGraph.js.map