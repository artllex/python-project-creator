"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.aiFrameworkIds = exports.extraDevelopmentIds = exports.infrastructureIds = void 0;
exports.isFunctionalCapability = isFunctionalCapability;
exports.infrastructureIds = [
    "pyspark-local",
    "spark-connect",
];
exports.extraDevelopmentIds = [
    "pydantic",
    "pydantic-settings",
    "github-actions",
    "package-build",
    "package-publish",
];
exports.aiFrameworkIds = [
    "ai-langchain",
    "ai-langgraph",
    "ai-llamaindex",
];
function isFunctionalCapability(id) {
    return (id !== "databricks" &&
        id !== "pyspark-local" &&
        !exports.infrastructureIds.includes(id) &&
        !exports.extraDevelopmentIds.includes(id) &&
        !exports.aiFrameworkIds.includes(id));
}
//# sourceMappingURL=moduleSections.js.map