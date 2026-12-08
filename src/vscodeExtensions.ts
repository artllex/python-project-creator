import * as vscode from "vscode";

import { unique } from "./collections";
import { ProjectOptions, ProjectTarget } from "./models";
import { ProcessExecutionError } from "./processRunner";
import { runWslScript } from "./wslRunner";

interface ExtensionRecommendation {
  id: string;
  label: string;
}

const EXTENSION_LABELS: Record<string, string> = {
  "databricks.databricks": "Databricks",
  "ms-python.python": "Python",
  "ms-toolsai.jupyter": "Jupyter",
  "charliermarsh.ruff": "Ruff",
  "quarto.quarto": "Quarto",
};

export function recommendedExtensionIds(options: ProjectOptions): string[] {
  return unique(
    [
      ...options.template.recommendedExtensions,
      ...(options.editor?.typeChecking ? ["ms-python.vscode-pylance"] : []),
      ...(options.editor?.debug ? ["ms-python.debugpy"] : []),
      ...(options.editor?.documents || options.editor?.web
        ? ["esbenp.prettier-vscode"]
        : []),
      ...(options.editor?.documents ? ["tamasfe.even-better-toml"] : []),
      ...options.modules.flatMap((module) => module.recommendedExtensions),
    ].map((value) => value.toLowerCase()),
  );
}

export async function offerRecommendedExtensionInstallation(
  target: ProjectTarget,
  options: ProjectOptions,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  if (options.editor?.extensions === "recommend") {
    output.appendLine(
      "Extension recommendations saved; installation was not selected.",
    );
    return;
  }
  const recommendations = recommendedExtensionIds(options).map(
    (id): ExtensionRecommendation => ({
      id,
      label: EXTENSION_LABELS[id] ?? id,
    }),
  );
  const installed = await installedExtensionIds(target, output, token);
  if (!installed) {
    output.appendLine(
      "Could not inspect installed VS Code extensions. Workspace recommendations were still generated.",
    );
    return;
  }

  const missing = recommendations.filter(
    (recommendation) => !installed.has(recommendation.id),
  );
  if (missing.length === 0) {
    output.appendLine("All recommended VS Code extensions are installed.");
    return;
  }

  const list = missing
    .map((recommendation) => `â€˘ ${recommendation.label}`)
    .join("\n");
  const selection =
    options.editor?.extensions === "install"
      ? "Install recommended extensions"
      : await vscode.window.showInformationMessage(
          `Some recommended VS Code extensions are missing:\n\n${list}`,
          { modal: true },
          "Install recommended extensions",
          "Not now",
        );

  if (selection !== "Install recommended extensions") {
    output.appendLine(
      "Recommended VS Code extension installation was skipped.",
    );
    return;
  }

  const failed: string[] = [];
  let completed = 0;
  for (const recommendation of missing) {
    if (token.isCancellationRequested) {
      output.appendLine(
        "Extension installation cancelled. Recommendations remain available.",
      );
      break;
    }
    try {
      output.appendLine(`Installing VS Code extension: ${recommendation.id}`);
      if (target.kind === "windows") {
        await vscode.commands.executeCommand(
          "workbench.extensions.installExtension",
          recommendation.id,
        );
      } else {
        await installExtensionsInWsl(
          target,
          [recommendation.id],
          output,
          token,
        );
      }
      completed++;
    } catch (error) {
      failed.push(recommendation.id);
      output.appendLine(
        `Could not install ${recommendation.id}: ${String(error)}`,
      );
    }
  }
  output.appendLine(
    `Extension installation: ${completed}/${missing.length} completed. Installation does not verify activation or formatter runtimes.`,
  );
  if (failed.length) {
    await vscode.window.showWarningMessage(
      `Could not install: ${failed.join(", ")}. Open Extensions and search @recommended to retry. Project creation has completed.`,
    );
  }
}

async function installedExtensionIds(
  target: ProjectTarget,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<Set<string> | undefined> {
  if (target.kind === "windows") {
    return new Set(
      vscode.extensions.all.map((extension) => extension.id.toLowerCase()),
    );
  }

  const script = String.raw`set -euo pipefail
command -v code >/dev/null 2>&1
code --list-extensions
`;
  try {
    const result = await runWslScript(target, script, [], output, token);
    return new Set(
      result.stdout
        .split(/\r?\n/)
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean),
    );
  } catch (error: unknown) {
    if (error instanceof ProcessExecutionError) {
      return undefined;
    }
    throw error;
  }
}

async function installExtensionsInWsl(
  target: Extract<ProjectTarget, { kind: "wsl" }>,
  extensionIds: string[],
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  const script = String.raw`set -euo pipefail
command -v code >/dev/null 2>&1
for extension_id in "$@"; do
  code --install-extension "$extension_id"
done
`;

  try {
    await runWslScript(target, script, extensionIds, output, token);
  } catch (error: unknown) {
    if (error instanceof ProcessExecutionError) {
      throw new Error(
        `Could not install recommended extensions in ${target.distroName}. ` +
          "Ensure the VS Code 'code' command is available inside WSL.",
      );
    }
    throw error;
  }
}
