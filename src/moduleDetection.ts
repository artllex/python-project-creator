import * as vscode from "vscode";
import { parseDocument, isMap } from "yaml";
import type { ModuleId, ProjectModuleDefinition } from "./models";
import { moduleMetadata } from "./moduleCatalog";
import { readText, uriExists } from "./workspaceFs";
import {
  dependencyName,
  readTomlStringArray,
  readTomlStringFromSection,
  hasTomlSection,
  inferPoetryPackageInclude,
} from "./tomlDocument";

// Documentation is descriptive, not evidence that a functional module exists.
export async function detectExistingModules(
  rootUri: vscode.Uri,
  pyproject: string,
  allModules: readonly ProjectModuleDefinition[],
): Promise<ModuleId[]> {
  const names = new Set(
    [
      ...readTomlStringArray(pyproject, "project", "dependencies"),
      ...readTomlStringArray(pyproject, "dependency-groups", "dev"),
    ].map(dependencyName),
  );
  const packageName =
    inferPoetryPackageInclude(pyproject) ??
    readTomlStringFromSection(pyproject, "project", "name")?.replace(
      /[-.]+/g,
      "_",
    );
  const detected: ModuleId[] = [];
  for (const module of allModules) {
    const rule = moduleMetadata(module.id).detection;
    const dependencyMatch =
      rule.packages?.some((name) => names.has(name)) ?? false;
    const sectionMatch =
      rule.sections?.some((section) => hasTomlSection(pyproject, section)) ??
      false;
    let fileMatch = false;
    for (const path of rule.markerFiles ?? []) {
      if (await uriExists(vscode.Uri.joinPath(rootUri, path))) {
        fileMatch = true;
        break;
      }
    }
    if (
      rule.pythonFile &&
      (!rule.allPackages || rule.allPackages.every((name) => names.has(name)))
    ) {
      const paths = ["src/" + rule.pythonFile, rule.pythonFile];
      if (packageName && /^[A-Za-z_][A-Za-z0-9_]*$/.test(packageName))
        paths.push(
          `src/${packageName}/${rule.pythonFile}`,
          `${packageName}/${rule.pythonFile}`,
        );
      for (const path of paths) {
        const uri = vscode.Uri.joinPath(rootUri, path);
        if (!(await uriExists(uri))) continue;
        const content = await readText(uri);
        const symbol = rule.symbol!;
        if (
          new RegExp(
            `^(?:async +)?def +${symbol}\\b|^${symbol}\\s*=`,
            "m",
          ).test(content)
        ) {
          fileMatch = true;
          break;
        }
      }
    }
    if (rule.workflow) {
      const workflows = vscode.Uri.joinPath(rootUri, ".github", "workflows");
      if (await uriExists(workflows)) {
        for (const [name, type] of await vscode.workspace.fs.readDirectory(
          workflows,
        )) {
          if (type !== vscode.FileType.File || !/\.ya?ml$/i.test(name))
            continue;
          const doc = parseDocument(
            await readText(vscode.Uri.joinPath(workflows, name)),
          );
          if (doc.errors.length)
            throw new Error(`Invalid GitHub Actions workflow: ${name}`);
          if (isMap(doc.get("jobs", true))) fileMatch = true;
        }
      }
    }
    if (dependencyMatch || sectionMatch || fileMatch) detected.push(module.id);
  }
  return detected;
}
