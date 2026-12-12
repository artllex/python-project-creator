import type { ModuleId } from "./models";
export const infrastructureIds: readonly ModuleId[] = [
  "jupyter",
  "pyspark-local",
  "spark-connect",
];
export const extraDevelopmentIds: readonly ModuleId[] = [
  "github-actions",
  "package-build",
  "package-publish",
];
export const aiFrameworkIds: readonly ModuleId[] = [
  "ai-langchain",
  "ai-langgraph",
  "ai-llamaindex",
];
export function isFunctionalCapability(id: ModuleId) {
  return (
    id !== "databricks" &&
    !infrastructureIds.includes(id) &&
    !extraDevelopmentIds.includes(id) &&
    !aiFrameworkIds.includes(id)
  );
}
