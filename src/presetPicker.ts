import * as vscode from "vscode";
import {
  customStep,
  withNavigation,
  canGoBack,
  goBack,
  quickPick,
} from "./wizardNavigation";
import { presetGroups, visiblePresetIds } from "./templateCatalog";
import {
  presetVariants,
  validFamilyVariant,
  mlModelIds,
  decodeMlModels,
  encodeMlModels,
  presetFamilyId,
  presetFamilyLabel,
  applyPresetVariant,
  type PresetPreferences,
} from "./presetVariants";
import type { TemplateDefinition } from "./models";
import { dependencyName } from "./tomlDocument";
import { libraryById } from "./libraryCatalog";
import { moduleMetadata } from "./moduleCatalog";
interface Choice {
  family: string;
  variant?: string;
  legacy?: boolean;
}
interface Item extends vscode.QuickPickItem {
  id: string;
  family?: string;
  variant?: string;
  legacy?: boolean;
}
export function presetDetail(
  template: TemplateDefinition,
  _description: string,
): string {
  const libraries = [
    ...template.runtimeDependencies,
    ...template.devDependencies,
  ].map((req) => libraryById.get(dependencyName(req) ?? ""));
  return `Libraries: ${
    libraries
      .filter((lib) => lib && !lib.capabilityId)
      .map((lib) => lib!.label)
      .join(", ") || "none"
  }. Capabilities: ${[...new Set([...libraries.filter((lib) => lib?.capabilityId).map((lib) => lib!.label), ...template.defaultModules.map((id) => moduleMetadata(id).guide.title)])].join(", ") || "none preselected"}.`;
}
export async function pickPreset(
  templates: readonly TemplateDefinition[],
  initialId?: string,
  keepLegacy = false,
  preferences?: PresetPreferences,
  initialVariant?: string,
): Promise<TemplateDefinition | undefined> {
  const initialFamily = initialId
    ? presetFamilyId(initialId)
    : preferences?.state.lastFamily;
  const variantFor = (family: string) =>
    family === initialFamily &&
    initialVariant &&
    validFamilyVariant(family, initialVariant)
      ? initialVariant
      : (preferences?.state.variants[family] ??
        presetVariants[family]?.[0]?.id);
  const direct = new Set(["data-science", "econometrics"]);
  const resolve = (choice: Choice) =>
    choice.legacy
      ? templates.find((t) => t.id === choice.family)!
      : direct.has(choice.family)
        ? templates.find((t) => t.id === choice.family)!
        : applyPresetVariant(templates, choice.family, choice.variant);
  // The fallback retains the same choices for hosts without native QuickInput support.
  if (!vscode.QuickInputButtons?.Back) {
    const rows: Array<
      vscode.QuickPickItem & { template?: TemplateDefinition; choice?: Choice }
    > = [];
    for (const group of presetGroups) {
      rows.push({
        label: group.label,
        kind: vscode.QuickPickItemKind.Separator,
      });
      for (const preset of group.presets) {
        const choice = { family: preset.id, variant: variantFor(preset.id) };
        const template = resolve(choice);
        rows.push({
          label: presetFamilyLabel(preset.id, template.label),
          template,
          choice,
          picked: preset.id === initialFamily,
          detail: presetDetail(template, preset.description),
        });
      }
    }
    if (keepLegacy && initialId && !visiblePresetIds.includes(initialFamily!)) {
      const template = templates.find((t) => t.id === initialId);
      if (template) {
        rows.push({ label: "Current project (legacy preset)", kind: -1 });
        rows.push({
          label: template.label,
          template,
          choice: { family: initialId, legacy: true },
          picked: true,
        });
      }
    }
    const selected = await quickPick(rows, {
      title: "Python Project Creator — Step 2: Project preset",
      canPickMany: false,
      matchOnDetail: true,
      ignoreFocusOut: true,
    });
    if (selected?.choice)
      await preferences?.save?.(
        selected.choice.family,
        selected.choice.variant,
      );
    return selected?.template;
  }
  return withNavigation(async () => {
    const familyChoice = await customStep<Choice | undefined>(
      "preset-family",
      async (previous) => {
        let choice: Choice | undefined,
          back = false;
        const q = vscode.window.createQuickPick<Item>();
        q.title = "Python Project Creator — Step 2: Project preset";
        q.placeholder = "Select a project preset";
        q.ignoreFocusOut = true;
        q.canSelectMany = false;
        q.matchOnDetail = true;
        q.keepScrollPosition = true;
        q.buttons = canGoBack() ? [vscode.QuickInputButtons.Back] : [];
        const items: Item[] = [];
        for (const group of presetGroups) {
          items.push({
            id: "section:" + group.label,
            label: group.label,
            kind: vscode.QuickPickItemKind.Separator,
          });
          for (const preset of group.presets) {
            const variants = direct.has(preset.id)
                ? undefined
                : presetVariants[preset.id],
              current = variantFor(preset.id);
            const template = resolve({ family: preset.id, variant: current });
            items.push({
              id: preset.id,
              family: preset.id,
              label: presetFamilyLabel(preset.id, template.label),
              description: variants?.find((v) => v.id === current)?.label,
              detail:
                preset.description +
                (variants
                  ? " Variants: " +
                    variants.map((v) => v.label).join(", ") +
                    "."
                  : ""),
              buttons: [],
            });
          }
        }
        if (
          keepLegacy &&
          initialId &&
          !visiblePresetIds.includes(initialFamily!)
        ) {
          const template = templates.find((t) => t.id === initialId);
          if (template) {
            items.push({
              id: "legacy-section",
              label: "Current project (legacy preset)",
              kind: -1,
            });
            items.push({
              id: "legacy:" + initialId,
              family: initialId,
              legacy: true,
              label: template.label,
              detail: presetDetail(
                template,
                "Keep this recorded preset; requirements remain preserved.",
              ),
            });
          }
        }
        q.items = items;
        const active =
          items.find(
            (item) =>
              previous?.family !== undefined &&
              previous.family === item.family &&
              !!previous?.legacy === !!item.legacy,
          ) ??
          items.find(
            (item) => item.family === initialFamily && item.kind !== -1,
          ) ??
          items.find((item) => item.kind !== -1);
        if (active) q.activeItems = [active];
        const result = await new Promise<Choice | undefined>(
          (resolvePromise) => {
            const subs = [
              q.onDidTriggerButton(() => {
                back = true;
                const item = q.activeItems[0];
                if (item?.family)
                  choice = { family: item.family, legacy: item.legacy };
                q.hide();
              }),
              q.onDidAccept(() => {
                const item = q.selectedItems[0] ?? q.activeItems[0];
                if (!item?.family) return;
                choice = {
                  family: item.family,
                  legacy: item.legacy,
                };
                q.hide();
              }),
              q.onDidHide(() => {
                subs.forEach((sub) => sub.dispose());
                q.dispose();
                resolvePromise(choice);
              }),
            ];
            q.show();
          },
        );
        if (back) goBack(result);
        return result;
      },
    );
    if (!familyChoice) return undefined;
    let choice = familyChoice;
    if (!choice.legacy && choice.family === "machine-learning") {
      const current = decodeMlModels(variantFor(choice.family)) ?? [
        ...mlModelIds,
      ];
      const selected = await quickPick(
        mlModelIds.map((id) => ({
          id,
          label: id,
          picked: current.includes(id),
          detail: presetDetail(
            applyPresetVariant(templates, choice.family, id),
            "",
          ),
        })),
        {
          title: "Python Project Creator — Step 2.1: Machine Learning models",
          placeHolder: "Select model libraries; customise further in Step 3",
          canPickMany: true,
          ignoreFocusOut: true,
          matchOnDetail: true,
        },
      );
      if (!selected) return undefined;
      choice = {
        ...choice,
        variant: encodeMlModels(selected.map((item) => item.id)),
      };
    }
    const variants = presetVariants[choice.family];
    if (
      !choice.legacy &&
      !direct.has(choice.family) &&
      choice.family !== "machine-learning" &&
      variants
    ) {
      const current = variantFor(choice.family);
      const base = applyPresetVariant(templates, choice.family, current);
      const selected = await quickPick(
        variants.map((variant) => ({
          id: variant.id,
          label: variant.label,
          picked: variant.id === current,

          detail: presetDetail(
            applyPresetVariant(templates, choice.family, variant.id),
            variant.description,
          ),
        })),
        {
          title: `Python Project Creator — Step 2.1: ${presetFamilyLabel(choice.family, base.label)} variant`,
          placeHolder: "Choose one starting variant",
          ignoreFocusOut: true,
          matchOnDetail: true,
        },
      );
      if (!selected) return undefined;
      choice = { ...choice, variant: selected.id };
    }
    const selected = resolve(choice);
    if (!choice.legacy)
      await preferences?.save?.(choice.family, choice.variant);
    return selected;
  });
}
