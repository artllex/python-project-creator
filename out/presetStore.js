"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PresetStore = exports.presetKey = void 0;
exports.rememberedLibraries = rememberedLibraries;
const presetMemoryValues_1 = require("./presetMemoryValues");
const node_crypto_1 = require("node:crypto");
const libraryCatalog_1 = require("./libraryCatalog");
const tomlDocument_1 = require("./tomlDocument");
const presetVariants_1 = require("./presetVariants");
const KEY = "pythonProjectCreator.presetStore.v1";
const presetKey = (template) => template.userPresetId ?? (0, presetVariants_1.presetFamilyId)(template.id);
exports.presetKey = presetKey;
function rememberedLibraries(defaults, selected) {
    const groups = new Set(defaults.map((id) => libraryCatalog_1.libraryById.get(id)?.group).filter(Boolean));
    return selected.filter((id) => groups.has(libraryCatalog_1.libraryById.get(id)?.group));
}
const legacyFrameworkPackages = {
    "ai-langchain": "langchain",
    "ai-langgraph": "langgraph",
    "ai-llamaindex": "llama-index-core",
};
function legacyFrameworks(steps) {
    const caps = steps?.["Python Project Creator — Step 4: Project capabilities"];
    return Array.isArray(caps)
        ? caps.flatMap((id) => legacyFrameworkPackages[id] ?? [])
        : [];
}
function safeAi(raw) {
    return {
        ...(raw?.kerasBackend &&
            ["tensorflow", "torch", "jax"].includes(raw.kerasBackend)
            ? { kerasBackend: raw.kerasBackend }
            : {}),
        ...(typeof raw?.torchIndex === "string" &&
            /^https:\/\/download\.pytorch\.org\/whl\/(cpu|cu[0-9]{2,4})$/.test(raw.torchIndex)
            ? { torchIndex: raw.torchIndex }
            : {}),
        ...(typeof raw?.tensorflowGpu === "boolean"
            ? { tensorflowGpu: raw.tensorflowGpu }
            : {}),
    };
}
class PresetStore {
    context;
    enabled;
    state;
    constructor(context, enabled = true) {
        this.context = context;
        this.enabled = enabled;
        const raw = context.globalState.get(KEY);
        this.state =
            raw &&
                Array.isArray(raw.users) &&
                raw.memories &&
                typeof raw.memories === "object"
                ? {
                    revisions: raw.revisions && typeof raw.revisions === "object"
                        ? structuredClone(raw.revisions)
                        : {},
                    memories: structuredClone(raw.memories),
                    users: structuredClone(raw.users).filter((user) => user &&
                        typeof user.key === "string" &&
                        user.key.startsWith("user:") &&
                        typeof user.label === "string" &&
                        Array.isArray(user.libraries) &&
                        Array.isArray(user.extras)),
                }
                : { revisions: {}, memories: {}, users: [] };
    }
    async flush() {
        await this.context.globalState.update(KEY, structuredClone(this.state));
    }
    users(base) {
        return this.state.users
            .filter((user) => typeof user.key === "string" &&
            typeof user.label === "string" &&
            Array.isArray(user.libraries))
            .map((user) => ({
            ...base,
            userPresetId: user.key,
            label: user.label,
            presetVariantId: undefined,
            runtimeDependencies: [
                ...new Set([...user.libraries, ...legacyFrameworks(user.steps)]),
            ]
                .filter((id) => libraryCatalog_1.libraryById.has(id) && !libraryCatalog_1.libraryById.get(id).dev)
                .map((id) => libraryCatalog_1.libraryById.get(id).requirement ?? id),
            devDependencies: user.libraries
                .filter((id) => libraryCatalog_1.libraryById.get(id)?.dev)
                .map((id) => libraryCatalog_1.libraryById.get(id).requirement ?? id),
            additionalRequirements: user.extras,
            defaultModules: [],
            defaultCapabilityIds: [],
        }));
    }
    draft(base, label) {
        return {
            ...base,
            userPresetId: "user:" + (0, node_crypto_1.randomUUID)(),
            label,
            runtimeDependencies: [],
            devDependencies: [],
            defaultModules: [],
            defaultCapabilityIds: [],
        };
    }
    hasLabel(label) {
        return this.state.users.some((user) => user.label.toLocaleLowerCase() === label.trim().toLocaleLowerCase());
    }
    scope(template) {
        return ((0, exports.presetKey)(template) +
            ":" +
            (this.state.revisions[(0, exports.presetKey)(template)] ?? 0));
    }
    read(template) {
        const key = (0, exports.presetKey)(template);
        const user = this.state.users.find((user) => user.key === key);
        const raw = (this.enabled ? this.state.memories[key] : undefined) ?? {
            libraries: user?.libraries,
            extras: user?.extras,
            steps: user?.steps ?? {},
            ai: user?.ai,
        };
        const steps = (0, presetMemoryValues_1.safeChoiceValues)(raw.steps);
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
            variant: (0, presetVariants_1.validFamilyVariant)((0, presetVariants_1.presetFamilyId)(template.id), raw.variant)
                ? raw.variant
                : undefined,
            libraries: Array.isArray(raw.libraries)
                ? [
                    ...new Set([
                        ...raw.libraries.filter((id) => libraryCatalog_1.libraryById.has(id)),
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
    async rememberLibraries(template, defaults, ids, extras) {
        if (!this.enabled)
            return;
        const key = (0, exports.presetKey)(template), previous = this.read(template);
        const libraries = rememberedLibraries(defaults, ids);
        const groups = new Set(defaults.map((id) => libraryCatalog_1.libraryById.get(id)?.group));
        // Unclassified extra requirements have no suggested group and are session-only for built-ins.
        const eligibleExtras = extras.filter((req) => groups.has(libraryCatalog_1.libraryById.get((0, tomlDocument_1.dependencyName)(req) ?? "")?.group));
        this.state.memories[key] = {
            ...previous,
            variant: template.presetVariantId,
            libraries,
            extras: template.userPresetId &&
                this.state.users.find((user) => user.key === template.userPresetId)
                    ?.extras.length
                ? [...extras]
                : eligibleExtras,
        };
        await this.flush();
    }
    async rememberSteps(template, steps) {
        if (!this.enabled)
            return;
        this.state.memories[(0, exports.presetKey)(template)] = {
            ...this.read(template),
            steps: (0, presetMemoryValues_1.safeChoiceValues)(steps),
        };
        await this.flush();
    }
    async rememberAi(template, ai) {
        if (!this.enabled)
            return;
        this.state.memories[(0, exports.presetKey)(template)] = {
            ...this.read(template),
            ai: safeAi(ai),
        };
        await this.flush();
    }
    async reset(template) {
        delete this.state.memories[(0, exports.presetKey)(template)];
        const key = (0, exports.presetKey)(template);
        this.state.revisions[key] = (this.state.revisions[key] ?? 0) + 1;
        await this.flush();
    }
    contains(key) {
        return this.state.users.some((user) => user.key === key);
    }
    async remove(key) {
        if (!this.contains(key))
            return false;
        this.state.users = this.state.users.filter((user) => user.key !== key);
        delete this.state.memories[key];
        delete this.state.revisions[key];
        await this.flush();
        return true;
    }
    async finalize(template, steps) {
        if (!template.userPresetId ||
            this.state.users.some((user) => user.key === template.userPresetId))
            return;
        this.state.users.push({
            ai: safeAi(template.ai),
            key: template.userPresetId,
            label: template.label,
            libraries: (template.selectedLibraryIds ?? []).filter((id) => libraryCatalog_1.libraryCatalog.some((lib) => lib.id === id)),
            extras: template.additionalRequirements ?? [],
            steps: (0, presetMemoryValues_1.safeChoiceValues)(steps),
        });
        // A user preset's initial definition includes every selected group and later-stage choice.
        delete this.state.memories[template.userPresetId];
        await this.flush();
    }
}
exports.PresetStore = PresetStore;
//# sourceMappingURL=presetStore.js.map