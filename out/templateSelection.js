"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.templateLibraries = templateLibraries;
exports.selectTemplateLibraries = selectTemplateLibraries;
exports.choosePreset = choosePreset;
exports.chooseTemplateWithLibraries = chooseTemplateWithLibraries;
const wizardNavigation_1 = require("./wizardNavigation");
const presetVariants_1 = require("./presetVariants");
const presetPicker_1 = require("./presetPicker");
const aiOptions_1 = require("./aiOptions");
const tomlDocument_1 = require("./tomlDocument");
const libraryCatalog_1 = require("./libraryCatalog");
const libraryPicker_1 = require("./libraryPicker");
// Presets describe initial selections; every registered library remains available.
function templateLibraries(template) {
    return [...template.runtimeDependencies, ...template.devDependencies].map((requirement) => {
        const id = (0, tomlDocument_1.dependencyName)(requirement);
        const definition = id ? libraryCatalog_1.libraryById.get(id) : undefined;
        if (!definition)
            throw new Error(`Unknown preset requirement: ${requirement}`);
        return definition;
    });
}
function selectTemplateLibraries(template, ids) {
    if (ids === undefined)
        return template; // Historical manifests retain their original preset semantics.
    for (const id of ids)
        if (!libraryCatalog_1.libraryById.has(id))
            throw new Error(`Unknown library '${id}'.`);
    const selected = new Set(ids);
    const allLibraries = libraryCatalog_1.libraryCatalog.filter((lib) => selected.has(lib.id));
    const libraries = allLibraries.filter((lib) => !lib.capabilityId);
    const runtime = libraries
        .filter((lib) => !lib.dev)
        .map((lib) => lib.requirement ?? lib.id);
    const dev = libraries
        .filter((lib) => lib.dev)
        .map((lib) => lib.requirement ?? lib.id);
    const data = libraries.some((lib) => ["wrangling", "data-access"].includes(lib.group));
    const models = libraries.some((lib) => ["ml", "ml-tools", "automl", "statistics"].includes(lib.group));
    const pycaret = selected.has("pycaret");
    const marketing = selected.has("pymc-marketing");
    const bayesian = selected.has("pymc") || selected.has("arviz");
    return {
        ...template,
        selectedLibraryIds: libraries.map((lib) => lib.id),
        defaultCapabilityIds: [
            ...new Set([
                ...template.defaultModules.filter((id) => ![
                    "ruff",
                    "pytest",
                    "mypy",
                    "pre-commit",
                    "github-actions",
                ].includes(id)),
                ...allLibraries.flatMap((lib) => lib.capabilityId ?? []),
            ]),
        ],
        runtimeDependencies: runtime,
        devDependencies: dev,
        folders: [
            ...new Set([
                ...template.folders,
                ...(data ? ["data/raw", "data/interim", "data/processed"] : []),
                ...(models ? ["models"] : []),
            ]),
        ],
        recommendedPython: pycaret
            ? "3.11"
            : marketing || bayesian
                ? "3.12"
                : template.recommendedPython,
        compatibilityNote: pycaret
            ? "The selected PyCaret 3.x line recommends Python 3.11 and constrains NumPy, pandas and SciPy. It may conflict with current Bayesian packages."
            : marketing
                ? "The selected current PyMC-Marketing release requires Python 3.12 or newer."
                : bayesian
                    ? "Current PyMC/ArviZ releases recommend Python 3.12 or newer. Older Python may resolve older library versions."
                    : undefined,
    };
}
async function choosePreset(templates, initialId, keepLegacy = false, preferences, initialVariant) {
    return (0, presetPicker_1.pickPreset)(templates, initialId, keepLegacy, preferences, initialVariant);
}
async function chooseTemplateWithLibraries(templates, initialId, initialLibraries, initialExtras = [], initialAi, preferences, initialVariant) {
    const recordedVariant = initialLibraries !== undefined && initialId
        ? (0, presetVariants_1.existingPresetVariantId)(initialId, initialVariant)
        : initialVariant;
    const preset = await choosePreset(templates, initialId, initialLibraries !== undefined, preferences, recordedVariant);
    if (!preset)
        return undefined;
    const ids = preset.id === initialId &&
        preset.presetVariantId === recordedVariant &&
        initialLibraries !== undefined
        ? initialLibraries
        : templateLibraries(preset).map((lib) => lib.id);
    // Validate a recorded selection before displaying it; never silently drop unknown IDs.
    selectTemplateLibraries(preset, ids);
    const legacy = ids.filter((id) => libraryCatalog_1.libraryById.get(id)?.capabilityId);
    const visible = ids.filter((id) => !libraryCatalog_1.libraryById.get(id)?.capabilityId);
    const extras = (0, wizardNavigation_1.wizardDraft)("additional-requirements", () => ({
        requirements: [...initialExtras],
        sharedAcrossPresets: true,
    }));
    const selected = await (0, libraryPicker_1.chooseLibraryGroups)(preset.label +
        (preset.presetVariantId ? ` — ${preset.presetVariantId}` : ""), visible, undefined, extras);
    if (selected === undefined)
        return undefined;
    const customIds = extras.requirements
        .map(tomlDocument_1.dependencyName)
        .filter((id) => !!id && libraryCatalog_1.libraryById.has(id));
    let result = selectTemplateLibraries(preset, [
        ...selected,
        ...legacy,
        ...customIds,
    ]);
    result = { ...result, additionalRequirements: extras.requirements };
    return (0, aiOptions_1.chooseAiOptions)(result, initialAi);
}
//# sourceMappingURL=templateSelection.js.map