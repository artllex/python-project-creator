import * as vscode from "vscode";
import { ModuleId, ProjectModuleDefinition } from "./models";
import { uriExists } from "./workspaceFs";
import {
  dependencyName,
  readTomlStringArray,
  hasTomlSection,
} from "./tomlDocument";
interface ModuleDetector {
  id: ModuleId;
  packages?: readonly string[];
  sections?: readonly string[];
  markerFiles?: readonly string[];
}
const DETECTORS: readonly ModuleDetector[] = [
  {
    id: "github-actions",
    markerFiles: ["docs/guides/capabilities/github-actions.md"],
  },
  {
    id: "pyspark-local",
    packages: ["pyspark"],
    markerFiles: ["docs/guides/capabilities/pyspark-local.md"],
  },
  {
    id: "spark-connect",
    packages: ["pyspark-client"],
    markerFiles: ["docs/guides/capabilities/spark-connect.md"],
  },
  { id: "rest-api", markerFiles: ["docs/guides/capabilities/rest-api.md"] },
  {
    id: "http-client",
    markerFiles: ["docs/guides/capabilities/http-client.md"],
  },
  { id: "smtp-email", markerFiles: ["docs/guides/capabilities/smtp-email.md"] },

  { id: "ruff", packages: ["ruff"], sections: ["tool.ruff", "tool.ruff.lint"] },
  {
    id: "pytest",
    packages: ["pytest", "pytest-cov"],
    sections: ["tool.pytest.ini_options"],
  },
  { id: "mypy", packages: ["mypy"], sections: ["tool.mypy"] },
  {
    id: "pre-commit",
    packages: ["pre-commit"],
    markerFiles: [".pre-commit-config.yaml"],
  },
  { id: "jupyter", packages: ["jupyterlab", "ipykernel"] },
  { id: "quarto", markerFiles: ["_quarto.yml"] },
  { id: "sqlalchemy", packages: ["sqlalchemy"] },
];
export async function detectExistingModules(
  rootUri: vscode.Uri,
  pyproject: string,
  allModules: readonly ProjectModuleDefinition[],
): Promise<ModuleId[]> {
  const available = new Set(allModules.map((module) => module.id));
  const names = new Set(
    [
      ...readTomlStringArray(pyproject, "project", "dependencies"),
      ...readTomlStringArray(pyproject, "dependency-groups", "dev"),
    ].map(dependencyName),
  );
  const detected: ModuleId[] = [];
  for (const detector of DETECTORS) {
    if (!available.has(detector.id)) {
      continue;
    }
    const pyprojectMatch =
      (detector.packages?.some((pkg) => names.has(pkg)) ?? false) ||
      (detector.sections?.some((section) =>
        hasTomlSection(pyproject, section),
      ) ??
        false);
    const fileMatch = await anyMarkerExists(
      rootUri,
      detector.markerFiles ?? [],
    );
    if (pyprojectMatch || fileMatch) {
      detected.push(detector.id);
    }
  }
  return detected;
}
async function anyMarkerExists(
  rootUri: vscode.Uri,
  relativePaths: readonly string[],
): Promise<boolean> {
  for (const relativePath of relativePaths) {
    const uri = vscode.Uri.joinPath(rootUri, ...relativePath.split("/"));
    if (await uriExists(uri)) {
      return true;
    }
  }
  return false;
}
