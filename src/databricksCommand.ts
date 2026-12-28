import * as vscode from "vscode";
import { parseManifest } from "./projectAdoption";
import { uriExists } from "./workspaceFs";
import { GuideOwnership } from "./guideOwnership";
import { ProjectFilePlan } from "./filePlan";
import { chooseWorkspaceFolder } from "./moduleAdditionWizard";
import { createProjectTarget } from "./platform";
import { planDatabricksFiles } from "./databricksFiles";
import { chooseDatabricksOptions } from "./databricksWizard";
import { renderGuide } from "./guideContent";
import { showCommandError } from "./commandUi";

// Works for company repositories without adopting their package manager or creator manifest.
export async function configureDatabricksCommand(
  output: vscode.OutputChannel,
  context?: vscode.ExtensionContext,
): Promise<void> {
  try {
    if (!vscode.workspace.isTrusted)
      throw new Error("Trust the workspace before configuring Databricks.");
    const folder = await chooseWorkspaceFolder();
    if (!folder) return;
    createProjectTarget(folder.uri);
    const options = await chooseDatabricksOptions(
      folder.name,
      false,
      await uriExists(vscode.Uri.joinPath(folder.uri, "databricks.yml")),
      context,
    );
    if (!options) return;
    const io = new ProjectFilePlan();
    const manifestUri = vscode.Uri.joinPath(
      folder.uri,
      ".python-project-creator.json",
    );
    const manifest = (await io.uriExists(manifestUri))
      ? parseManifest(await io.readText(manifestUri))
      : undefined;
    const packageName = manifest?.packageName ?? "ppc_databricks_example";
    const result = await planDatabricksFiles(
      folder.uri,
      folder.name,
      packageName,
      options,
      io,
    );
    if (manifest && !manifest.modules.includes("databricks"))
      await io.writeText(
        manifestUri,
        JSON.stringify(
          {
            ...JSON.parse(await io.readText(manifestUri)),
            modules: [...manifest.modules, "databricks"],
          },
          null,
          2,
        ) + "\n",
      );
    const guideUri = vscode.Uri.joinPath(
      folder.uri,
      "docs",
      "guides",
      "capabilities",
      "databricks.md",
    );
    await io.createDirectory(
      vscode.Uri.joinPath(folder.uri, "docs", "guides", "capabilities"),
    );
    if (!(await io.uriExists(guideUri))) {
      const content = renderGuide("databricks", {
        projectName: folder.name,
        packageName,
        pythonVersion:
          manifest?.pythonRequested ?? "See your project configuration",
        projectManager: manifest?.projectManager ?? "uv",
        pythonProvider: manifest?.pythonProvider ?? "existing",
      });
      await io.writeText(guideUri, content);
      const ownership = await GuideOwnership.load(folder.uri, io);
      ownership.record("capabilities/databricks.md", content);
      await ownership.save();
    }
    const readmeUri = vscode.Uri.joinPath(folder.uri, "README.md");
    const readme = (await io.uriExists(readmeUri))
      ? await io.readText(readmeUri)
      : "";
    const guidePath = "docs/guides/capabilities/databricks.md";
    if (!readme.includes(guidePath))
      await io.writeText(
        readmeUri,
        readme.trimEnd() +
          `\n\n## Databricks\n\nStart here: [Databricks guide](${guidePath}).\n`,
      );
    await io.apply();
    const summary = [
      result.preservedBundle
        ? "Existing databricks.yml preserved."
        : "Development bundle configuration created.",
      options.examples
        ? result.examplesWritten
          ? "Notebook, Python example and tests prepared."
          : "Existing example files preserved; no example files replaced."
        : "Existing project structure retained.",
      "Review sync exclusions and Python environment settings, then connect using the official Databricks extension.",
    ].join(" ");
    output.appendLine(summary);
    await vscode.window
      .showInformationMessage(summary, "Open guide")
      .then(async (choice) => {
        if (choice === "Open guide")
          await vscode.window.showTextDocument(guideUri);
      });
  } catch (error) {
    await showCommandError(output, "Could not configure Databricks", error);
  }
}
