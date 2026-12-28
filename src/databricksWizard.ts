import type * as vscode from "vscode";
import { chooseWorkspaceHost } from "./databricksWorkspaceHistory";
import { stageTitle } from "./wizardNavigation";
import { quickPick, inputBox } from "./wizardNavigation";
import { DatabricksOptions } from "./models";
import {
  defaultDatabricksOptions,
  validateDatabricksName,
  validateWorkspaceHost,
} from "./databricksFiles";

export async function chooseDatabricksOptions(
  projectName: string,
  newProject: boolean,
  existingBundle = false,
  context?: vscode.ExtensionContext,
): Promise<DatabricksOptions | undefined> {
  const example = await quickPick(
    [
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
        detail:
          "Existing files are preserved. Authentication and compute are configured in the official Databricks extension.",
      },
    ],
    {
      title: stageTitle(11, "Databricks: How will you work?"),
      ignoreFocusOut: true,
    },
  );
  if (!example) return undefined;
  const defaults = defaultDatabricksOptions(projectName);
  if (existingBundle) return { ...defaults, examples: example.examples };
  const bundleName = await inputBox({
    title: stageTitle(11, "Databricks: Bundle name"),
    prompt:
      "Used only when databricks.yml does not already exist. Existing configuration is preserved.",
    value: defaults.bundleName,
    validateInput: validateDatabricksName,
    ignoreFocusOut: true,
  });
  if (bundleName === undefined) return undefined;
  const workspaceHost = context
    ? await chooseWorkspaceHost(context)
    : await inputBox({
        title: stageTitle(11, "Databricks: Workspace URL (optional)"),
        prompt:
          "Leave empty to choose the workspace in the official extension. Enter no tokens or credentials.",
        value: "",
        placeHolder: "https://your-workspace-host",
        validateInput: validateWorkspaceHost,
        ignoreFocusOut: true,
      });
  if (workspaceHost === undefined) return undefined;
  return {
    ...defaults,
    bundleName,
    workspaceHost: workspaceHost || undefined,
    examples: example.examples,
  };
}
