import { registerProjectCreatedNotice } from "./projectCreatedNotice";
import { registerEmbeddedFormatting } from "./embeddedFormatting";
import { registerProjectNotebooks } from "./projectNotebooks";
import { configureDatabricksCommand } from "./databricksCommand";
import { refreshGuidesCommand } from "./refreshGuidesCommand";
import {
  useProjectInterpreter,
  registerProjectInterpreterSelection,
} from "./projectInterpreter";
import * as vscode from "vscode";
import { configureToolInstallation } from "./toolInstallation";

import { addModuleCommand } from "./addModuleCommand";
import { createProjectCommand } from "./createProjectCommand";

const NEW_PROJECT_COMMAND = "pythonProjectCreator.newProject";
const ADD_MODULE_COMMAND = "pythonProjectCreator.addModule";

export function activate(context: vscode.ExtensionContext): void {
  const output = vscode.window.createOutputChannel("Python Project Creator");

  context.subscriptions.push(
    output,
    vscode.commands.registerCommand(
      "pythonProjectCreator.configureDatabricks",
      () => configureDatabricksCommand(output, context),
    ),
    vscode.commands.registerCommand("pythonProjectCreator.refreshGuides", () =>
      refreshGuidesCommand(context, output),
    ),
    vscode.commands.registerCommand(
      "pythonProjectCreator.useProjectInterpreter",
      () => useProjectInterpreter(output, true),
    ),
    vscode.commands.registerCommand(
      "pythonProjectCreator.configureToolInstallation",
      configureToolInstallation,
    ),
    vscode.commands.registerCommand(NEW_PROJECT_COMMAND, () =>
      createProjectCommand(context, output),
    ),
    vscode.commands.registerCommand(
      "pythonProjectCreator.configureTemplate",
      () => addModuleCommand(context, output, true),
    ),
    vscode.commands.registerCommand(ADD_MODULE_COMMAND, () =>
      addModuleCommand(context, output),
    ),
  );
  registerProjectInterpreterSelection(context, output);
  registerProjectNotebooks(context, output);
  registerEmbeddedFormatting(context, output);
  registerProjectCreatedNotice(context, output);
}

export function deactivate(): void {
  // Resources are disposed through ExtensionContext subscriptions.
}
