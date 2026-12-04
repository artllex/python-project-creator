import * as vscode from "vscode";

import { addModuleCommand } from "./addModuleCommand";
import { createProjectCommand } from "./createProjectCommand";

const NEW_PROJECT_COMMAND = "pythonProjectCreator.newProject";
const ADD_MODULE_COMMAND = "pythonProjectCreator.addModule";

export function activate(context: vscode.ExtensionContext): void {
  const output = vscode.window.createOutputChannel(
    "Python Project Creator",
  );

  context.subscriptions.push(
    output,
    vscode.commands.registerCommand(NEW_PROJECT_COMMAND, () =>
      createProjectCommand(context, output),
    ),
    vscode.commands.registerCommand(ADD_MODULE_COMMAND, () =>
      addModuleCommand(context, output),
    ),
  );
}

export function deactivate(): void {
  // Resources are disposed through ExtensionContext subscriptions.
}
