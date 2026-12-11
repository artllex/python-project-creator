"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.effectiveRuntimeDependencies = effectiveRuntimeDependencies;
exports.effectiveDevDependencies = effectiveDevDependencies;
exports.selectedTemplateRequirements = selectedTemplateRequirements;
const integrationRequirements_1 = require("./integrationRequirements");
const tomlDocument_1 = require("./tomlDocument");
const collections_1 = require("./collections");
const moduleGraph_1 = require("./moduleGraph");
function effectiveRuntimeDependencies(options) {
    const values = [
        ...selectedTemplateRequirements(options.template),
        ...(0, integrationRequirements_1.integrationRequirements)(options.modules.map((module) => module.id)),
        ...options.modules.flatMap((module) => module.runtimeDependencies),
    ];
    const names = new Set();
    return values.filter((value) => {
        const name = (0, tomlDocument_1.dependencyName)(value);
        if (names.has(name))
            return false;
        names.add(name);
        return true;
    });
}
function effectiveDevDependencies(options) {
    const values = [
        ...options.template.devDependencies,
        ...options.modules.flatMap((module) => module.devDependencies),
    ];
    if ((0, moduleGraph_1.hasModule)(options.modules, "mypy") &&
        effectiveRuntimeDependencies(options).some((req) => (0, tomlDocument_1.dependencyName)(req) === "pandas")) {
        values.push("pandas-stubs", "types-python-dateutil");
    }
    return (0, collections_1.unique)(values);
}
function selectedTemplateRequirements(template) {
    return [
        ...(template.additionalRequirements ?? []).filter((req) => !template.runtimeDependencies.some((base) => base.includes(" @ ") &&
            (0, tomlDocument_1.dependencyName)(base) === (0, tomlDocument_1.dependencyName)(req) &&
            /^[A-Za-z0-9._-]+$/.test(req))),
        ...template.runtimeDependencies.map((req) => req === "tensorflow" && template.ai?.tensorflowGpu
            ? "tensorflow[and-cuda]"
            : req),
    ];
}
//# sourceMappingURL=projectDependencies.js.map