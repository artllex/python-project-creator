"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.effectiveRuntimeDependencies = effectiveRuntimeDependencies;
exports.effectiveDevDependencies = effectiveDevDependencies;
const collections_1 = require("./collections");
const moduleGraph_1 = require("./moduleGraph");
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
//# sourceMappingURL=projectDependencies.js.map