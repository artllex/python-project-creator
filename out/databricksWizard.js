"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.chooseDatabricksOptions = chooseDatabricksOptions;
const databricksWorkspaceHistory_1 = require("./databricksWorkspaceHistory");
const wizardNavigation_1 = require("./wizardNavigation");
const wizardNavigation_2 = require("./wizardNavigation");
const databricksFiles_1 = require("./databricksFiles");
async function chooseDatabricksOptions(projectName, newProject, existingBundle = false, context) {
    const example = await (0, wizardNavigation_2.quickPick)([
        {
            id: "examples",
            label: newProject
                ? "Start with a notebook and Python code"
                : "Use the existing project structure",
            examples: newProject,
            detail: newProject
                ? "Add a notebook calling src/ and a small unit test. No Spark or Connect packages are installed."
                : "Keep existing code and notebooks; add only missing configuration and a guide.",
        },
        {
            id: "configuration",
            label: newProject
                ? "Configuration and guide only"
                : "Add a notebook and Python example",
            examples: !newProject,
            detail: "Existing files are preserved. Authentication and compute are configured in the official Databricks extension.",
        },
    ], {
        title: (0, wizardNavigation_1.stageTitle)(11, "Databricks: How will you work?"),
        ignoreFocusOut: true,
    });
    if (!example)
        return undefined;
    const defaults = (0, databricksFiles_1.defaultDatabricksOptions)(projectName);
    if (existingBundle)
        return { ...defaults, examples: example.examples };
    const bundleName = await (0, wizardNavigation_2.inputBox)({
        title: (0, wizardNavigation_1.stageTitle)(11, "Databricks: Bundle name"),
        prompt: "Used only when databricks.yml does not already exist. Existing configuration is preserved.",
        value: defaults.bundleName,
        validateInput: databricksFiles_1.validateDatabricksName,
        ignoreFocusOut: true,
    });
    if (bundleName === undefined)
        return undefined;
    const workspaceHost = context
        ? await (0, databricksWorkspaceHistory_1.chooseWorkspaceHost)(context)
        : await (0, wizardNavigation_2.inputBox)({
            title: (0, wizardNavigation_1.stageTitle)(11, "Databricks: Workspace URL (optional)"),
            prompt: "Leave empty to choose the workspace in the official extension. Enter no tokens or credentials.",
            value: "",
            placeHolder: "https://your-workspace-host",
            validateInput: databricksFiles_1.validateWorkspaceHost,
            ignoreFocusOut: true,
        });
    if (workspaceHost === undefined)
        return undefined;
    return {
        ...defaults,
        bundleName,
        workspaceHost: workspaceHost || undefined,
        examples: example.examples,
    };
}
//# sourceMappingURL=databricksWizard.js.map