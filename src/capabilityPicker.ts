import { isFunctionalCapability } from "./moduleSections";
import { quickPick } from "./wizardNavigation";
import * as vscode from "vscode";
import { capabilityGroups, moduleMetadata } from "./moduleCatalog";
import type { ModuleId, ProjectModuleDefinition } from "./models";
interface Item extends vscode.QuickPickItem {
  module?: ProjectModuleDefinition;
}
export async function chooseCapabilities(
  modules: readonly ProjectModuleDefinition[],
  initial: readonly ModuleId[] = [],
): Promise<ModuleId[] | undefined> {
  const items: Item[] = [];
  for (const label of capabilityGroups) {
    const members = modules.filter(
      (module) =>
        module.category === "capability" &&
        isFunctionalCapability(module.id) &&
        moduleMetadata(module.id).group === label,
    );
    if (!members.length) continue;
    items.push({ label, kind: vscode.QuickPickItemKind.Separator });
    for (const module of members)
      items.push({
        label: module.label,
        detail: module.description,
        picked: initial.includes(module.id),
        module,
      });
  }
  const selected = await quickPick(items, {
    title: "Python Project Creator — Step 4: Project capabilities",
    placeHolder:
      "Preset recommendations are selected; change any capability before continuing.",
    canPickMany: true,
    ignoreFocusOut: true,
  });
  return selected?.filter((item) => item.module).map((item) => item.module!.id);
}
