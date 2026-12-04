import * as vscode from "vscode";

import { unique } from "./collections";
import { ModuleId, TemplateDefinition } from "./models";

const TEMPLATE_SOURCE_FILES = [
  "base.json",
  "minimal.json",
  "data-science.json",
  "machine-learning.json",
  "bayesian-marketing.json",
  "package.json",
];

const SELECTABLE_TEMPLATE_IDS = [
  "minimal",
  "data-science",
  "machine-learning",
  "bayesian-marketing",
  "package",
];

const KNOWN_MODULE_IDS = new Set<ModuleId>([
  "ruff",
  "pytest",
  "mypy",
  "pre-commit",
  "jupyter",
  "quarto",
  "sqlalchemy",
]);

interface TemplateSource
  extends Omit<
    TemplateDefinition,
    "quartoRecommended" | "recommendedExtensions" | "defaultModules"
  > {
  extends?: string;
  quartoRecommended?: boolean;
  recommendedExtensions?: string[];
  defaultModules?: ModuleId[];
}

export async function loadTemplates(
  extensionUri: vscode.Uri,
): Promise<TemplateDefinition[]> {
  const sources = new Map<string, TemplateSource>();

  for (const fileName of TEMPLATE_SOURCE_FILES) {
    const uri = vscode.Uri.joinPath(
      extensionUri,
      "resources",
      "templates",
      fileName,
    );
    const content = await vscode.workspace.fs.readFile(uri);
    const parsed = JSON.parse(new TextDecoder().decode(content)) as unknown;
    const source = validateTemplateSource(parsed, fileName);

    if (sources.has(source.id)) {
      throw new Error(`Duplicate template id: ${source.id}`);
    }
    sources.set(source.id, source);
  }

  return SELECTABLE_TEMPLATE_IDS.map((templateId) =>
    resolveTemplate(templateId, sources, new Set()),
  );
}

function resolveTemplate(
  templateId: string,
  sources: Map<string, TemplateSource>,
  resolving: Set<string>,
): TemplateDefinition {
  const source = sources.get(templateId);
  if (!source) {
    throw new Error(`Template '${templateId}' was not found.`);
  }

  if (resolving.has(templateId)) {
    throw new Error(
      `Circular template inheritance detected at '${templateId}'.`,
    );
  }

  if (!source.extends) {
    return {
      ...withoutExtends(source),
      quartoRecommended: source.quartoRecommended ?? false,
      recommendedExtensions: unique(source.recommendedExtensions ?? []),
      defaultModules: uniqueModules(source.defaultModules ?? []),
    };
  }

  const nextResolving = new Set(resolving);
  nextResolving.add(templateId);
  const parent = resolveTemplate(source.extends, sources, nextResolving);

  return {
    id: source.id,
    label: source.label,
    description: source.description,
    recommendedPython: source.recommendedPython,
    compatibilityNote: source.compatibilityNote,
    quartoRecommended:
      source.quartoRecommended ?? parent.quartoRecommended,
    runtimeDependencies: unique([
      ...parent.runtimeDependencies,
      ...source.runtimeDependencies,
    ]),
    devDependencies: unique([
      ...parent.devDependencies,
      ...source.devDependencies,
    ]),
    folders: unique([...parent.folders, ...source.folders]),
    recommendedExtensions: unique([
      ...parent.recommendedExtensions,
      ...(source.recommendedExtensions ?? []),
    ]),
    defaultModules: uniqueModules([
      ...parent.defaultModules,
      ...(source.defaultModules ?? []),
    ]),
  };
}

function withoutExtends(
  source: TemplateSource,
): Omit<
  TemplateDefinition,
  "quartoRecommended" | "recommendedExtensions" | "defaultModules"
> {
  return {
    id: source.id,
    label: source.label,
    description: source.description,
    recommendedPython: source.recommendedPython,
    compatibilityNote: source.compatibilityNote,
    runtimeDependencies: [...source.runtimeDependencies],
    devDependencies: [...source.devDependencies],
    folders: [...source.folders],
  };
}

function validateTemplateSource(
  value: unknown,
  sourceName: string,
): TemplateSource {
  if (!isRecord(value)) {
    throw new Error(`Template ${sourceName} is not a JSON object.`);
  }

  const requiredStrings = [
    "id",
    "label",
    "description",
    "recommendedPython",
  ] as const;

  for (const key of requiredStrings) {
    if (typeof value[key] !== "string" || !value[key].trim()) {
      throw new Error(`Template ${sourceName} has invalid '${key}'.`);
    }
  }

  const requiredArrays = [
    "runtimeDependencies",
    "devDependencies",
    "folders",
  ] as const;
  for (const key of requiredArrays) {
    if (
      !Array.isArray(value[key]) ||
      value[key].some((item) => typeof item !== "string")
    ) {
      throw new Error(`Template ${sourceName} has invalid '${key}'.`);
    }
  }

  if (
    value.recommendedExtensions !== undefined &&
    (!Array.isArray(value.recommendedExtensions) ||
      value.recommendedExtensions.some((item) => typeof item !== "string"))
  ) {
    throw new Error(
      `Template ${sourceName} has invalid 'recommendedExtensions'.`,
    );
  }

  if (
    value.defaultModules !== undefined &&
    (!Array.isArray(value.defaultModules) ||
      value.defaultModules.some(
        (item) =>
          typeof item !== "string" ||
          !KNOWN_MODULE_IDS.has(item as ModuleId),
      ))
  ) {
    throw new Error(`Template ${sourceName} has invalid 'defaultModules'.`);
  }

  if (
    value.quartoRecommended !== undefined &&
    typeof value.quartoRecommended !== "boolean"
  ) {
    throw new Error(
      `Template ${sourceName} has invalid 'quartoRecommended'.`,
    );
  }

  if (value.extends !== undefined && typeof value.extends !== "string") {
    throw new Error(`Template ${sourceName} has invalid 'extends'.`);
  }

  if (
    value.compatibilityNote !== undefined &&
    typeof value.compatibilityNote !== "string"
  ) {
    throw new Error(
      `Template ${sourceName} has invalid 'compatibilityNote'.`,
    );
  }

  return value as unknown as TemplateSource;
}

function uniqueModules(values: ModuleId[]): ModuleId[] {
  return unique(values);
}

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
