import * as vscode from "vscode";

import {
  ModuleId,
  ProjectModuleDefinition,
} from "./models";
import { uriExists } from "./workspaceFs";

interface ModuleDetector {
  id: ModuleId;
  matchesPyproject?: (lowerPyproject: string) => boolean;
  markerFiles?: readonly string[];
}

const DETECTORS: readonly ModuleDetector[] = [
  {
    id: "ruff",
    matchesPyproject: (content) =>
      content.includes('"ruff"') || content.includes("[tool.ruff]"),
  },
  {
    id: "pytest",
    matchesPyproject: (content) =>
      content.includes('"pytest"') ||
      content.includes('"pytest-cov"') ||
      content.includes("[tool.pytest.ini_options]"),
  },
  {
    id: "mypy",
    matchesPyproject: (content) =>
      content.includes('"mypy"') || content.includes("[tool.mypy]"),
  },
  {
    id: "pre-commit",
    matchesPyproject: (content) => content.includes('"pre-commit"'),
    markerFiles: [".pre-commit-config.yaml"],
  },
  {
    id: "jupyter",
    matchesPyproject: (content) =>
      content.includes('"jupyterlab"') || content.includes('"ipykernel"'),
  },
  {
    id: "quarto",
    markerFiles: ["_quarto.yml"],
  },
  {
    id: "sqlalchemy",
    matchesPyproject: (content) => content.includes('"sqlalchemy"'),
  },
];

export async function detectExistingModules(
  rootUri: vscode.Uri,
  pyproject: string,
  allModules: readonly ProjectModuleDefinition[],
): Promise<ModuleId[]> {
  const available = new Set(allModules.map((module) => module.id));
  const lower = pyproject.toLowerCase();
  const detected: ModuleId[] = [];

  for (const detector of DETECTORS) {
    if (!available.has(detector.id)) {
      continue;
    }

    const pyprojectMatch = detector.matchesPyproject?.(lower) ?? false;
    const fileMatch = await anyMarkerExists(rootUri, detector.markerFiles ?? []);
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
