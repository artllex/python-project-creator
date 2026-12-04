import * as vscode from "vscode";

import { detectExistingModules } from "./moduleDetection";
import {
  ProjectManifest,
  ProjectModuleDefinition,
} from "./models";
import { validatePythonVersion } from "./naming";
import {
  hasTomlArrayInSection,
  inferPoetryPackageInclude,
  readTomlStringFromSection,
} from "./tomlDocument";
import { isRecord, readText, uriExists } from "./workspaceFs";

export async function readOrAdoptManifest(
  rootUri: vscode.Uri,
  allModules: readonly ProjectModuleDefinition[],
): Promise<ProjectManifest | undefined> {
  const manifestUri = vscode.Uri.joinPath(
    rootUri,
    ".python-project-creator.json",
  );
  if (await uriExists(manifestUri)) {
    return parseManifest(await readText(manifestUri));
  }

  const pyprojectUri = vscode.Uri.joinPath(rootUri, "pyproject.toml");
  if (!(await uriExists(pyprojectUri))) {
    throw new Error(
      "The current workspace has neither .python-project-creator.json " +
        "nor pyproject.toml.",
    );
  }

  const adoptionChoice = await vscode.window.showWarningMessage(
    "This project has no Python Project Creator manifest. The extension " +
      "can inspect its PEP 621 pyproject.toml, detect existing modules and " +
      "adopt the project before adding new modules.",
    { modal: true },
    "Adopt project",
  );
  if (adoptionChoice !== "Adopt project") {
    return undefined;
  }

  const pyproject = await readText(pyprojectUri);
  assertCompatiblePyproject(pyproject);

  const projectName =
    readTomlStringFromSection(pyproject, "project", "name") ??
    lastUriSegment(rootUri) ??
    "python-project";
  const packageName =
    inferPoetryPackageInclude(pyproject) ?? safePackageName(projectName);
  const pythonVersion = await confirmPythonVersion(rootUri, pyproject);
  if (!pythonVersion) {
    return undefined;
  }

  return {
    schemaVersion: 1,
    projectName,
    packageName,
    templateId: "minimal",
    templateLabel: "Adopted existing project",
    profile: "custom",
    modules: await detectExistingModules(rootUri, pyproject, allModules),
    pythonRequested: pythonVersion,
    pythonResolved: pythonVersion,
  };
}

export function parseManifest(content: string): ProjectManifest {
  const value = JSON.parse(content) as unknown;
  if (!isProjectManifest(value)) {
    throw new Error("The Python Project Creator manifest is invalid.");
  }
  return value;
}

export function assertCompatiblePyproject(content: string): void {
  if (!content.includes("[project]")) {
    throw new Error(
      "Project adoption currently requires a PEP 621 [project] section.",
    );
  }
  if (!hasTomlArrayInSection(content, "project", "dependencies")) {
    throw new Error(
      "Project adoption requires a dependencies array in [project].",
    );
  }
  if (!hasTomlArrayInSection(content, "dependency-groups", "dev")) {
    throw new Error(
      "Project adoption currently requires [dependency-groups] with a dev array.",
    );
  }
}

async function confirmPythonVersion(
  rootUri: vscode.Uri,
  pyproject: string,
): Promise<string | undefined> {
  const versionUri = vscode.Uri.joinPath(rootUri, ".python-version");
  let candidate: string | undefined;

  if (await uriExists(versionUri)) {
    const firstLine = (await readText(versionUri)).split(/\r?\n/)[0]?.trim();
    if (firstLine && validatePythonVersion(firstLine) === undefined) {
      candidate = firstLine;
    }
  }

  if (!candidate) {
    const requirement = readTomlStringFromSection(
      pyproject,
      "project",
      "requires-python",
    );
    candidate = requirement?.match(/\b3\.\d+(?:\.\d+)?\b/)?.[0];
  }

  const selected = await vscode.window.showInputBox({
    title: "Python Project Creator: Adopt project",
    prompt: "Confirm the Python version used to manage this existing project",
    value: candidate ?? "3.11",
    placeHolder: "3.11",
    ignoreFocusOut: true,
    validateInput: validatePythonVersion,
  });
  return selected?.trim();
}

function isProjectManifest(value: unknown): value is ProjectManifest {
  if (!isRecord(value)) {
    return false;
  }
  return (
    value.schemaVersion === 1 &&
    typeof value.projectName === "string" &&
    typeof value.packageName === "string" &&
    typeof value.templateId === "string" &&
    typeof value.templateLabel === "string" &&
    typeof value.profile === "string" &&
    Array.isArray(value.modules) &&
    value.modules.every((item) => typeof item === "string") &&
    typeof value.pythonRequested === "string" &&
    typeof value.pythonResolved === "string"
  );
}

function safePackageName(projectName: string): string {
  const value = projectName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return value || "project";
}

function lastUriSegment(uri: vscode.Uri): string | undefined {
  return uri.path.split("/").filter(Boolean).at(-1);
}
