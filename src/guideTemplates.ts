import { readFileSync } from "node:fs";
import { join } from "node:path";

const templates = new Map<string, string>();

// Only generator-owned resources are cached. Target project guides are never overwritten here.
export function renderGuideTemplate(
  id: string,
  values: Record<string, string> = {},
): string {
  if (!/^[a-z-]+$/.test(id))
    throw new Error("Invalid guide template identifier.");
  let template = templates.get(id);
  if (template === undefined) {
    template = readFileSync(
      join(__dirname, "..", "resources", "guides", `${id}.md`),
      "utf8",
    );
    templates.set(id, template);
  }
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
    if (!(key in values)) throw new Error(`Missing guide value: ${key}`);
    return values[key];
  });
}
