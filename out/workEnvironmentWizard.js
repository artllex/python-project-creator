"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.chooseWorkEnvironment = chooseWorkEnvironment;
exports.chooseInfrastructure = chooseInfrastructure;
const moduleSections_1 = require("./moduleSections");
const wizardNavigation_1 = require("./wizardNavigation");
async function chooseWorkEnvironment(databricks = false) {
    const selected = await (0, wizardNavigation_1.quickPick)([
        {
            id: "local",
            label: "Local",
            picked: !databricks,
            detail: "Run code on this computer or in WSL using a local Python environment.",
        },
        {
            id: "databricks",
            label: "Databricks",
            picked: databricks,
            detail: "Develop in VS Code and run code in a Databricks workspace. A local Python environment remains available for tests and tooling.",
        },
    ], {
        title: "Python Project Creator — Step 6: Work environment",
        placeHolder: "Choose where you will run project code",
        ignoreFocusOut: true,
    });
    return selected?.id;
}
async function chooseInfrastructure(environment, modules, initial = [], quarto = false) {
    // Workspace execution supplies its own notebook/Spark infrastructure.
    if (environment === "databricks")
        return [];
    const selected = await (0, wizardNavigation_1.quickPick)(modules
        .filter((module) => moduleSections_1.infrastructureIds.includes(module.id))
        .map((module) => ({
        module,
        label: module.id === "jupyter" ? "Local Jupyter notebooks" : module.label,
        picked: initial.includes(module.id) || (quarto && module.id === "jupyter"),
        detail: module.id === "jupyter" && quarto
            ? "Required by Quarto reports; included even if unchecked."
            : module.description,
    })), {
        title: "Python Project Creator — Step 6.1: Local execution infrastructure",
        canPickMany: true,
        ignoreFocusOut: true,
        placeHolder: "Optional local notebook and Spark runtimes. Choose at most one Spark implementation.",
    });
    if (!selected)
        return undefined;
    const ids = selected.map((item) => item.module.id);
    if (quarto && !ids.includes("jupyter"))
        ids.push("jupyter");
    if (ids.includes("pyspark-local") && ids.includes("spark-connect")) {
        await import("vscode").then((vscode) => vscode.window.showWarningMessage("Choose only one local Spark implementation."));
        const corrected = ids.filter((id) => id !== "spark-connect");
        await (0, wizardNavigation_1.saveChoice)("Python Project Creator — Step 6.1: Local execution infrastructure", corrected);
        return chooseInfrastructure(environment, modules, corrected, quarto);
    }
    await (0, wizardNavigation_1.saveChoice)("Python Project Creator — Step 6.1: Local execution infrastructure", ids);
    return ids;
}
//# sourceMappingURL=workEnvironmentWizard.js.map