import type { ModuleId } from "./models";
export const infrastructureIds: readonly ModuleId[] = [
  "pyspark-local",
  "spark-connect",
];
export const extraDevelopmentIds: readonly ModuleId[] = [
  "pydantic",
  "pydantic-settings",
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
    id !== "pyspark-local" &&
    !infrastructureIds.includes(id) &&
    !extraDevelopmentIds.includes(id) &&
    !aiFrameworkIds.includes(id)
  );
}
