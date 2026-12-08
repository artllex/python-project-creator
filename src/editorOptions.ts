import type { EditorOptions } from "./models";

export function isEditorOptions(value: unknown): value is EditorOptions {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const options = value as Record<string, unknown>;
  return (
    ["off", "format", "fix"].includes(String(options.formatOnSave)) &&
    (options.fixOnSave === undefined ||
      typeof options.fixOnSave === "boolean") &&
    ["install", "recommend"].includes(String(options.extensions)) &&
    ["documents", "web", "tasks", "debug", "typeChecking"].every(
      (key) => typeof options[key] === "boolean",
    )
  );
}
