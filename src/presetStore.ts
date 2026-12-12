import { safeChoiceValues } from "./presetMemoryValues";
import type * as vscode from "vscode";
import { randomUUID } from "node:crypto";
import type { AIOptions, TemplateDefinition } from "./models";
import { libraryById, libraryCatalog } from "./libraryCatalog";
import { dependencyName } from "./tomlDocument";
import { presetFamilyId, validFamilyVariant } from "./presetVariants";

export type ChoiceValues = Record<string, string | string[]>;
interface Memory {
  ai?: AIOptions;
  variant?: string;
  libraries?: string[];
  extras?: string[];
  steps: ChoiceValues;
}
interface UserPreset {
  ai?: AIOptions;
  key: string;
  label: string;
  libraries: string[];
  extras: string[];
  steps: ChoiceValues;
}
interface State {
  revisions: Record<string, number>;
  memories: Record<string, Memory>;
  users: UserPreset[];
}
const KEY = "pythonProjectCreator.presetStore.v1";
export const presetKey = (template: TemplateDefinition) =>
  template.userPresetId ?? presetFamilyId(template.id);
export function rememberedLibraries(
  defaults: readonly string[],
  selected: readonly string[],
): string[] {
  const groups = new Set(
    defaults.map((id) => libraryById.get(id)?.group).filter(Boolean),
  );
  return selected.filter((id) => groups.has(libraryById.get(id)?.group));
}
const legacyFrameworkPackages: Record<string, string> = {
  "ai-langchain": "langchain",
  "ai-langgraph": "langgraph",
  "ai-llamaindex": "llama-index-core",
};
function legacyFrameworks(steps: ChoiceValues | undefined): string[] {
  const caps = steps?.["Python Project Creator — Step 4: Project capabilities"];
  return Array.isArray(caps)
    ? caps.flatMap((id) => legacyFrameworkPackages[id] ?? [])
    : [];
}
function safeAi(raw?: AIOptions): AIOptions {
  return {
    ...(raw?.kerasBackend &&
    ["tensorflow", "torch", "jax"].includes(raw.kerasBackend)
      ? { kerasBackend: raw.kerasBackend }
      : {}),
    ...(typeof raw?.torchIndex === "string" &&
    /^https:\/\/download\.pytorch\.org\/whl\/(cpu|cu[0-9]{2,4})$/.test(
      raw.torchIndex,
    )
      ? { torchIndex: raw.torchIndex }
      : {}),
    ...(typeof raw?.tensorflowGpu === "boolean"
      ? { tensorflowGpu: raw.tensorflowGpu }
      : {}),
  };
}
export class PresetStore {
  private state: State;
  constructor(
    private context: vscode.ExtensionContext,
    private enabled = true,
  ) {
    const raw = context.globalState.get<State>(KEY);
    this.state =
      raw &&
      Array.isArray(raw.users) &&
      raw.memories &&
      typeof raw.memories === "object"
        ? {
            revisions:
              raw.revisions && typeof raw.revisions === "object"
                ? structuredClone(raw.revisions)
                : {},
            memories: structuredClone(raw.memories),
            users: structuredClone(raw.users).filter(
              (user) =>
                user &&
                typeof user.key === "string" &&
                user.key.startsWith("user:") &&
                typeof user.label === "string" &&
                Array.isArray(user.libraries) &&
                Array.isArray(user.extras),
            ),
          }
        : { revisions: {}, memories: {}, users: [] };
  }
  private async flush() {
    await this.context.globalState.update(KEY, structuredClone(this.state));
  }
  users(base: TemplateDefinition): TemplateDefinition[] {
    return this.state.users
      .filter(
        (user) =>
          typeof user.key === "string" &&
          typeof user.label === "string" &&
          Array.isArray(user.libraries),
      )
      .map((user) => ({
        ...base,
        userPresetId: user.key,
        label: user.label,
        presetVariantId: undefined,
        runtimeDependencies: [
          ...new Set([...user.libraries, ...legacyFrameworks(user.steps)]),
        ]
          .filter((id) => libraryById.has(id) && !libraryById.get(id)!.dev)
          .map((id) => libraryById.get(id)!.requirement ?? id),
        devDependencies: user.libraries
          .filter((id) => libraryById.get(id)?.dev)
          .map((id) => libraryById.get(id)!.requirement ?? id),
        additionalRequirements: user.extras,
        defaultModules: [],
        defaultCapabilityIds: [],
      }));
  }
  draft(base: TemplateDefinition, label: string): TemplateDefinition {
    return {
      ...base,
      userPresetId: "user:" + randomUUID(),
      label,
      runtimeDependencies: [],
      devDependencies: [],
      defaultModules: [],
      defaultCapabilityIds: [],
    };
  }
  hasLabel(label: string) {
    return this.state.users.some(
      (user) =>
        user.label.toLocaleLowerCase() === label.trim().toLocaleLowerCase(),
    );
  }
  scope(template: TemplateDefinition) {
    return (
      presetKey(template) +
      ":" +
      (this.state.revisions[presetKey(template)] ?? 0)
    );
  }
  read(template: TemplateDefinition): Memory {
    const key = presetKey(template);
    const user = this.state.users.find((user) => user.key === key);
    const raw = (this.enabled ? this.state.memories[key] : undefined) ?? {
      libraries: user?.libraries,
      extras: user?.extras,
      steps: user?.steps ?? {},
      ai: user?.ai,
    };
    const steps = safeChoiceValues(raw.steps);
    if (raw.libraries?.includes("mlflow")) {
      const capsKey = "Python Project Creator — Step 4: Project capabilities";
      steps[capsKey] = [
        ...new Set([
          ...(Array.isArray(steps[capsKey]) ? steps[capsKey] : []),
          "mlflow",
        ]),
      ];
    }
    return {
      ai: safeAi(raw.ai),
      variant: validFamilyVariant(presetFamilyId(template.id), raw.variant)
        ? raw.variant
        : undefined,
      libraries: Array.isArray(raw.libraries)
        ? [
            ...new Set([
              ...raw.libraries.filter((id) => libraryById.has(id)),
              ...legacyFrameworks(raw.steps),
            ]),
          ]
        : undefined,
      extras: Array.isArray(raw.extras)
        ? raw.extras.filter((req) => typeof req === "string")
        : undefined,
      steps,
    };
  }
  async rememberLibraries(
    template: TemplateDefinition,
    defaults: readonly string[],
    ids: readonly string[],
    extras: readonly string[],
  ) {
    if (!this.enabled) return;
    const key = presetKey(template),
      previous = this.read(template);
    const libraries = rememberedLibraries(defaults, ids);
    const groups = new Set(defaults.map((id) => libraryById.get(id)?.group));
    // Unclassified extra requirements have no suggested group and are session-only for built-ins.
    const eligibleExtras = extras.filter((req) =>
      groups.has(libraryById.get(dependencyName(req) ?? "")?.group),
    );
    this.state.memories[key] = {
      ...previous,
      variant: template.presetVariantId,
      libraries,
      extras:
        template.userPresetId &&
        this.state.users.find((user) => user.key === template.userPresetId)
          ?.extras.length
          ? [...extras]
          : eligibleExtras,
    };
    await this.flush();
  }
  async rememberSteps(template: TemplateDefinition, steps: ChoiceValues) {
    if (!this.enabled) return;
    this.state.memories[presetKey(template)] = {
      ...this.read(template),
      steps: safeChoiceValues(steps),
    };
    await this.flush();
  }
  async rememberAi(template: TemplateDefinition, ai?: AIOptions) {
    if (!this.enabled) return;
    this.state.memories[presetKey(template)] = {
      ...this.read(template),
      ai: safeAi(ai),
    };
    await this.flush();
  }
  async reset(template: TemplateDefinition) {
    delete this.state.memories[presetKey(template)];
    const key = presetKey(template);
    this.state.revisions[key] = (this.state.revisions[key] ?? 0) + 1;
    await this.flush();
  }
  contains(key?: string) {
    return this.state.users.some((user) => user.key === key);
  }
  async remove(key: string) {
    if (!this.contains(key)) return false;
    this.state.users = this.state.users.filter((user) => user.key !== key);
    delete this.state.memories[key];
    delete this.state.revisions[key];
    await this.flush();
    return true;
  }
  async finalize(template: TemplateDefinition, steps: ChoiceValues) {
    if (
      !template.userPresetId ||
      this.state.users.some((user) => user.key === template.userPresetId)
    )
      return;
    this.state.users.push({
      ai: safeAi(template.ai),
      key: template.userPresetId,
      label: template.label,
      libraries: (template.selectedLibraryIds ?? []).filter((id) =>
        libraryCatalog.some((lib) => lib.id === id),
      ),
      extras: template.additionalRequirements ?? [],
      steps: safeChoiceValues(steps),
    });
    // A user preset's initial definition includes every selected group and later-stage choice.
    delete this.state.memories[template.userPresetId];
    await this.flush();
  }
}
