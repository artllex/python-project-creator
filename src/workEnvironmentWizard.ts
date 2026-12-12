import type { ModuleId, ProjectModuleDefinition } from "./models";
import { infrastructureIds } from "./moduleSections";
import { quickPick, saveChoice } from "./wizardNavigation";
export async function chooseWorkEnvironment(
  databricks = false,
): Promise<"local" | "databricks" | undefined> {
  const selected = await quickPick(
    [
      {
        id: "local" as const,
        label: "Local",
        picked: !databricks,
        detail:
          "Run code on this computer or in WSL using a local Python environment.",
      },
      {
        id: "databricks" as const,
        label: "Databricks",
        picked: databricks,
        detail:
          "Develop in VS Code and run code in a Databricks workspace. A local Python environment remains available for tests and tooling.",
      },
    ],
    {
      title: "Python Project Creator — Step 6: Work environment",
      placeHolder: "Choose where you will run project code",
      ignoreFocusOut: true,
    },
  );
  return selected?.id;
}

export async function chooseInfrastructure(
  environment: "local" | "databricks",
  modules: readonly ProjectModuleDefinition[],
  initial: readonly ModuleId[] = [],
  quarto = false,
): Promise<ModuleId[] | undefined> {
  // Workspace execution supplies its own notebook/Spark infrastructure.
  if (environment === "databricks") return [];
  const selected = await quickPick(
    modules
      .filter((module) => infrastructureIds.includes(module.id))
      .map((module) => ({
        module,
        label:
          module.id === "jupyter" ? "Local Jupyter notebooks" : module.label,
        picked:
          initial.includes(module.id) || (quarto && module.id === "jupyter"),
        detail:
          module.id === "jupyter" && quarto
            ? "Required by Quarto reports; included even if unchecked."
            : module.description,
      })),
    {
      title:
        "Python Project Creator — Step 6.1: Local execution infrastructure",
      canPickMany: true,
      ignoreFocusOut: true,
      placeHolder:
        "Optional local notebook and Spark runtimes. Choose at most one Spark implementation.",
    },
  );
  if (!selected) return undefined;
  const ids = selected.map((item) => item.module.id);
  if (quarto && !ids.includes("jupyter")) ids.push("jupyter");
  if (ids.includes("pyspark-local") && ids.includes("spark-connect")) {
    await import("vscode").then((vscode) =>
      vscode.window.showWarningMessage(
        "Choose only one local Spark implementation.",
      ),
    );
    const corrected = ids.filter((id) => id !== "spark-connect");
    await saveChoice(
      "Python Project Creator — Step 6.1: Local execution infrastructure",
      corrected,
    );
    return chooseInfrastructure(environment, modules, corrected, quarto);
  }
  await saveChoice(
    "Python Project Creator — Step 6.1: Local execution infrastructure",
    ids,
  );
  return ids;
}
