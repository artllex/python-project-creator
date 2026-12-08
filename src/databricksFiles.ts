import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as vscode from "vscode";
import { stringify, parseDocument, isMap } from "yaml";
import { DatabricksOptions } from "./models";
import { WorkspaceAccess } from "./filePlan";
import { mergeJsoncDefaults, mergeJsoncRecommendations } from "./jsoncDocument";

export const databricksExcludes = [
  ".git/**",
  ".vscode/**",
  ".venv/**",
  ".conda/**",
  ".databricks/**",
  "**/__pycache__/**",
  "**/.ipynb_checkpoints/**",
  ".pytest_cache/**",
  ".mypy_cache/**",
  ".ruff_cache/**",
  ".quarto/**",
  "_output/**",
  "build/**",
  "dist/**",
  "**/*.egg-info/**",
  ".coverage",
  "htmlcov/**",
  ".env",
  ".env.*",
  ".python-project-creator.json",
  ".pdm-python",
  "data/**",
  "models/**",
  "checkpoints/**",
  "*.pem",
  "*.key",
];
export const defaultDatabricksOptions = (name: string): DatabricksOptions => ({
  bundleName:
    name.replace(/[^A-Za-z0-9_-]/g, "-").replace(/^[^A-Za-z0-9]+/, "") ||
    "python-project",
  target: "dev",
  extraExcludes: [],
  examples: false,
});
export function validateDatabricksName(value: string): string | undefined {
  return /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(value)
    ? undefined
    : "Use letters, digits, hyphens or underscores; start with a letter or digit.";
}
export function validateWorkspaceHost(value: string): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      url.pathname === "/"
    )
      return undefined;
  } catch {
    /* Report a field validation error below. */
  }
  return "Enter only an HTTPS workspace URL, without credentials, query or path.";
}
export function renderDatabricksConfig(options: DatabricksOptions): string {
  const nameError =
    validateDatabricksName(options.bundleName) ??
    validateDatabricksName(options.target);
  const hostError = validateWorkspaceHost(options.workspaceHost ?? "");
  if (nameError || hostError) throw new Error(nameError ?? hostError);
  if (
    options.extraExcludes.some((value) => !value.trim() || /[\r\n]/.test(value))
  )
    throw new Error(
      "Each extra sync exclusion must be a non-empty single line.",
    );
  return stringify({
    bundle: { name: options.bundleName },
    workspace: {
      root_path:
        "/Workspace/Users/${workspace.current_user.userName}/python-projects/${bundle.name}/${bundle.target}",
    },
    targets: {
      [options.target]: {
        mode: "development",
        default: true,
        ...(options.workspaceHost
          ? { workspace: { host: options.workspaceHost } }
          : {}),
      },
    },
    sync: {
      include: ["wheels/*.whl"],
      exclude: [...new Set([...databricksExcludes, ...options.extraExcludes])],
    },
  });
}

// All writes go through the caller's staging/transaction; never execute Python or contact Databricks.
export async function planDatabricksFiles(
  root: vscode.Uri,
  projectName: string,
  packageName: string,
  selected: DatabricksOptions | undefined,
  io: WorkspaceAccess,
): Promise<{ preservedBundle: boolean; examplesWritten: boolean }> {
  const options = selected ?? defaultDatabricksOptions(projectName);
  const bundleUri = vscode.Uri.joinPath(root, "databricks.yml");
  const preservedBundle = await io.uriExists(bundleUri);
  if (preservedBundle) {
    const doc = parseDocument(await io.readText(bundleUri), {
      uniqueKeys: true,
    });
    if (doc.errors.length || !isMap(doc.contents))
      throw new Error(
        "Existing databricks.yml is invalid YAML; no configuration was updated.",
      );
    // Includes, resources, profiles, targets and sync policy remain entirely user-owned.
  } else await io.writeText(bundleUri, renderDatabricksConfig(options));

  const editor = vscode.Uri.joinPath(root, ".vscode");
  await io.createDirectory(editor);
  const settingsUri = vscode.Uri.joinPath(editor, "settings.json");
  const settings = (await io.uriExists(settingsUri))
    ? await io.readText(settingsUri)
    : "{}\n";
  await io.writeText(
    settingsUri,
    mergeJsoncDefaults(settings, {
      "databricks.python.environmentSetup": "manual",
    }),
  );
  const extUri = vscode.Uri.joinPath(editor, "extensions.json");
  const ext = (await io.uriExists(extUri)) ? await io.readText(extUri) : "{}\n";
  await io.writeText(
    extUri,
    mergeJsoncRecommendations(ext, [
      "databricks.databricks",
      "ms-toolsai.jupyter",
    ]),
  );
  const ignoreUri = vscode.Uri.joinPath(root, ".gitignore");
  const ignore = (await io.uriExists(ignoreUri))
    ? await io.readText(ignoreUri)
    : "";
  if (!ignore.split(/\r?\n/).includes(".databricks/"))
    await io.writeText(
      ignoreUri,
      ignore.trimEnd() + "\n\n# Databricks local state\n.databricks/\n",
    );

  let examplesWritten = false;
  if (options.examples) {
    const files = databricksExamples(packageName);
    // Preserve the complete example set on collision rather than generate a broken half-example.
    let collision = false;
    for (const [name, text] of Object.entries(files)) {
      const uri = vscode.Uri.joinPath(root, name);
      if ((await io.uriExists(uri)) && (await io.readText(uri)) !== text)
        collision = true;
    }
    if (!collision) {
      for (const [name, text] of Object.entries(files)) {
        await io.createDirectory(
          vscode.Uri.joinPath(root, ...name.split("/").slice(0, -1)),
        );
        await io.writeText(vscode.Uri.joinPath(root, name), text);
      }
      examplesWritten = true;
    }
  }
  return { preservedBundle, examplesWritten };
}

export function databricksExamples(
  packageName: string,
): Record<string, string> {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(packageName))
    throw new Error("Invalid example package name.");
  const files = JSON.parse(
    readFileSync(
      join(__dirname, "..", "resources", "databricks-examples.json"),
      "utf8",
    ),
  ) as Record<string, string>;
  return Object.fromEntries(
    Object.entries(files).map(([name, body]) => [
      name.replaceAll("{{packageName}}", packageName),
      body.replaceAll("{{packageName}}", packageName),
    ]),
  );
}
