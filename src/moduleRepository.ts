import * as vscode from "vscode";

import { ModuleId, ProjectModuleDefinition } from "./models";

const MODULE_SOURCE_FILES = [
  "ruff.json",
  "pytest.json",
  "mypy.json",
  "pre-commit.json",
  "jupyter.json",
  "quarto.json",
  "sqlalchemy.json",
  "github-actions.json",
  "pyspark-local.json",
  "spark-connect.json",
  "rest-api.json",
  "http-client.json",
  "smtp-email.json",
];

const KNOWN_MODULE_IDS = new Set<ModuleId>([
  "ruff",
  "pytest",
  "mypy",
  "pre-commit",
  "jupyter",
  "quarto",
  "sqlalchemy",
  "github-actions",
  "pyspark-local",
  "spark-connect",
  "rest-api",
  "http-client",
  "smtp-email",
]);

export async function loadModules(
  extensionUri: vscode.Uri,
): Promise<ProjectModuleDefinition[]> {
  const modules: ProjectModuleDefinition[] = [];

  for (const fileName of MODULE_SOURCE_FILES) {
    const uri = vscode.Uri.joinPath(
      extensionUri,
      "resources",
      "modules",
      fileName,
    );
    const content = await vscode.workspace.fs.readFile(uri);
    const parsed = JSON.parse(new TextDecoder().decode(content)) as unknown;
    modules.push(validateModuleSource(parsed, fileName));
  }

  return modules;
}

function validateModuleSource(
  value: unknown,
  sourceName: string,
): ProjectModuleDefinition {
  if (!isRecord(value)) {
    throw new Error(`Module ${sourceName} is not a JSON object.`);
  }

  const id = requireString(value, "id", sourceName);
  if (!KNOWN_MODULE_IDS.has(id as ModuleId)) {
    throw new Error(`Unknown module id '${id}' in ${sourceName}.`);
  }
  const category = requireString(value, "category", sourceName);
  if (category !== "development" && category !== "capability") {
    throw new Error(`Invalid module category in ${sourceName}.`);
  }

  return {
    id: id as ModuleId,
    label: requireString(value, "label", sourceName),
    description: requireString(value, "description", sourceName),
    category,
    runtimeDependencies: requireStringArray(
      value,
      "runtimeDependencies",
      sourceName,
    ),
    devDependencies: requireStringArray(value, "devDependencies", sourceName),
    folders: requireStringArray(value, "folders", sourceName),
    recommendedExtensions: requireStringArray(
      value,
      "recommendedExtensions",
      sourceName,
    ),
    requiresModules: requireStringArray(
      value,
      "requiresModules",
      sourceName,
    ).map((dependency) => {
      if (!KNOWN_MODULE_IDS.has(dependency as ModuleId)) {
        throw new Error(
          `Unknown required module '${dependency}' in ${sourceName}.`,
        );
      }
      return dependency as ModuleId;
    }),
    requiresGit: requireBoolean(value, "requiresGit", sourceName),
  };
}

function requireString(
  value: Record<string, unknown>,
  key: string,
  sourceName: string,
): string {
  const candidate = value[key];
  if (typeof candidate !== "string" || !candidate.trim()) {
    throw new Error(`Module ${sourceName} has invalid '${key}'.`);
  }
  return candidate;
}

function requireBoolean(
  value: Record<string, unknown>,
  key: string,
  sourceName: string,
): boolean {
  const candidate = value[key];
  if (typeof candidate !== "boolean") {
    throw new Error(`Module ${sourceName} has invalid '${key}'.`);
  }
  return candidate;
}

function requireStringArray(
  value: Record<string, unknown>,
  key: string,
  sourceName: string,
): string[] {
  const candidate = value[key];
  if (
    !Array.isArray(candidate) ||
    candidate.some((item) => typeof item !== "string")
  ) {
    throw new Error(`Module ${sourceName} has invalid '${key}'.`);
  }
  return [...candidate];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
