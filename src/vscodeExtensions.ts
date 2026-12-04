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
  "ms-python.python": "Python",
  "ms-toolsai.jupyter": "Jupyter",
  "charliermarsh.ruff": "Ruff",
  "quarto.quarto": "Quarto",
};

export function recommendedExtensionIds(
  options: ProjectOptions,
): string[] {
  return unique([
    ...options.template.recommendedExtensions,
    ...options.modules.flatMap((module) => module.recommendedExtensions),
  ].map((value) => value.toLowerCase()));
}

export async function offerRecommendedExtensionInstallation(
  target: ProjectTarget,
  options: ProjectOptions,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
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
    .map((recommendation) => `• ${recommendation.label}`)
    .join("\n");
  const selection = await vscode.window.showInformationMessage(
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

  if (target.kind === "windows") {
    for (const recommendation of missing) {
      output.appendLine(
        `Installing VS Code extension: ${recommendation.id}`,
      );
      await vscode.commands.executeCommand(
        "workbench.extensions.installExtension",
        recommendation.id,
      );
    }
  } else {
    await installExtensionsInWsl(
      target,
      missing.map((recommendation) => recommendation.id),
      output,
      token,
    );
  }

  output.appendLine(
    `Installed ${missing.length} recommended VS Code extension(s).`,
  );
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
  code --install-extension "$extension_id" --force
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
