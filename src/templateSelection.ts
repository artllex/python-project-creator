import { wizardDraft } from "./wizardNavigation";
import { existingPresetVariantId } from "./presetVariants";
import { pickPreset } from "./presetPicker";
import type { PresetPreferences } from "./presetVariants";
import type { ModuleId, TemplateDefinition } from "./models";
import { chooseAiOptions } from "./aiOptions";
import { dependencyName } from "./tomlDocument";
import { libraryById, libraryCatalog } from "./libraryCatalog";
import { chooseLibraryGroups } from "./libraryPicker";

// Presets describe initial selections; every registered library remains available.
export function templateLibraries(template: TemplateDefinition) {
  return [...template.runtimeDependencies, ...template.devDependencies].map(
    (requirement) => {
      const id = dependencyName(requirement);
      const definition = id ? libraryById.get(id) : undefined;
      if (!definition)
        throw new Error(`Unknown preset requirement: ${requirement}`);
      return definition;
    },
  );
}
export function selectTemplateLibraries(
  template: TemplateDefinition,
  ids?: readonly string[],
): TemplateDefinition {
  if (ids === undefined) return template; // Historical manifests retain their original preset semantics.
  for (const id of ids)
    if (!libraryById.has(id)) throw new Error(`Unknown library '${id}'.`);
  const selected = new Set(ids);
  const allLibraries = libraryCatalog.filter((lib) => selected.has(lib.id));
  const libraries = allLibraries.filter((lib) => !lib.capabilityId);
  const runtime = libraries
    .filter((lib) => !lib.dev)
    .map((lib) => lib.requirement ?? lib.id);
  const dev = libraries
    .filter((lib) => lib.dev)
    .map((lib) => lib.requirement ?? lib.id);
  const data = libraries.some((lib) =>
    ["wrangling", "data-access"].includes(lib.group),
  );
  const models = libraries.some((lib) =>
    ["ml", "ml-tools", "automl", "statistics"].includes(lib.group),
  );
  const pycaret = selected.has("pycaret");
  const marketing = selected.has("pymc-marketing");
  const bayesian = selected.has("pymc") || selected.has("arviz");
  return {
    ...template,
    selectedLibraryIds: libraries.map((lib) => lib.id),
    defaultCapabilityIds: [
      ...new Set([
        ...template.defaultModules.filter(
          (id) =>
            ![
              "ruff",
              "pytest",
              "mypy",
              "pre-commit",
              "github-actions",
            ].includes(id),
        ),
        ...allLibraries.flatMap((lib) => lib.capabilityId ?? []),
      ]),
    ] as ModuleId[],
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
export async function choosePreset(
  templates: readonly TemplateDefinition[],
  initialId?: string,
  keepLegacy = false,
  preferences?: PresetPreferences,
  initialVariant?: string,
): Promise<TemplateDefinition | undefined> {
  return pickPreset(
    templates,
    initialId,
    keepLegacy,
    preferences,
    initialVariant,
  );
}
export async function chooseTemplateWithLibraries(
  templates: readonly TemplateDefinition[],
  initialId?: string,
  initialLibraries?: readonly string[],
  initialExtras: readonly string[] = [],
  initialAi?: import("./models").AIOptions,
  preferences?: PresetPreferences,
  initialVariant?: string,
): Promise<TemplateDefinition | undefined> {
  const recordedVariant =
    initialLibraries !== undefined && initialId
      ? existingPresetVariantId(initialId, initialVariant)
      : initialVariant;
  const preset = await choosePreset(
    templates,
    initialId,
    initialLibraries !== undefined,
    preferences,
    recordedVariant,
  );
  if (!preset) return undefined;
  const ids =
    preset.id === initialId &&
    preset.presetVariantId === recordedVariant &&
    initialLibraries !== undefined
      ? initialLibraries
      : templateLibraries(preset).map((lib) => lib.id);
  // Validate a recorded selection before displaying it; never silently drop unknown IDs.
  selectTemplateLibraries(preset, ids);
  const legacy = ids.filter((id) => libraryById.get(id)?.capabilityId);
  const visible = ids.filter((id) => !libraryById.get(id)?.capabilityId);
  const extras = wizardDraft("additional-requirements", () => ({
    requirements: [...initialExtras],
    sharedAcrossPresets: true,
  }));
  const selected = await chooseLibraryGroups(
    preset.label +
      (preset.presetVariantId ? ` — ${preset.presetVariantId}` : ""),
    visible,
    undefined,
    extras,
  );
  if (selected === undefined) return undefined;
  const customIds = extras.requirements
    .map(dependencyName)
    .filter((id): id is string => !!id && libraryById.has(id));
  let result = selectTemplateLibraries(preset, [
    ...selected,
    ...legacy,
    ...customIds,
  ]);
  result = { ...result, additionalRequirements: extras.requirements };
  return chooseAiOptions(result, initialAi);
}
