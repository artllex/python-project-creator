import { validPresetVariant } from "./presetVariants";
import { validAdditionalRequirements } from "./additionalRequirements";
import { validAiOptions } from "./aiOptions";
import { templateIds } from "./templateCatalog";
import { moduleIds } from "./moduleCatalog";
import {
  managers,
  managerDefinitions,
  compatibleManagers,
} from "./managerPolicy";
import { win32, posix } from "node:path";
import { createProjectTarget } from "./platform";
import { environmentPython, environmentFolder } from "./tooling";
import * as vscode from "vscode";

import { detectExistingModules } from "./moduleDetection";
import { isEditorOptions } from "./editorOptions";
import { ProjectManifest, ProjectModuleDefinition } from "./models";
import { validatePythonVersion } from "./naming";
import { versionMatchesRequest } from "./pythonRequest";
import {
  hasTomlArrayInSection,
  hasTomlSection,
  readTomlStringArray,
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
    const manifest = parseManifest(await readText(manifestUri), allModules);
    const pinUri = vscode.Uri.joinPath(rootUri, ".python-version");
    if (
      (await uriExists(pinUri)) &&
      (await readText(pinUri)).trim() !== manifest.pythonResolved
    ) {
      throw new Error(
        "The manifest Python version conflicts with .python-version. Reconcile the versions before adding modules.",
      );
    }
    return manifest;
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
  if (!isProjectName(projectName) || !isPackageName(packageName)) {
    throw new Error(
      "Project adoption requires a valid distribution name and a simple Python package identifier.",
    );
  }
  const pythonVersion = await confirmPythonVersion(rootUri, pyproject);
  if (!pythonVersion) {
    return undefined;
  }

  const detectedManagers: import("./models").ProjectManager[] = [];
  for (const manager of managers) {
    const file = managerDefinitions[manager].lockFile;
    if (await uriExists(vscode.Uri.joinPath(rootUri, file)))
      detectedManagers.push(manager);
  }
  if (!detectedManagers.length) {
    if (
      (await uriExists(vscode.Uri.joinPath(rootUri, "pdm.toml"))) ||
      hasTomlSection(pyproject, "tool.pdm")
    )
      detectedManagers.push("pdm");
    if (hasTomlSection(pyproject, "tool.hatch.envs.default"))
      detectedManagers.push("hatch");
    if (hasTomlSection(pyproject, "tool.uv")) detectedManagers.push("uv");
  }
  if (detectedManagers.length > 1)
    throw new Error(
      "Conflicting manager files exist. Reconcile the project manager before adoption.",
    );
  const selectedManager = detectedManagers[0] ?? "poetry";
  const target = createProjectTarget(rootUri);

  const interpreter = environmentPython(target, selectedManager);

  const hasEnvironment = await uriExists(
    vscode.Uri.joinPath(rootUri, environmentFolder(selectedManager)),
  );
  return {
    projectManager: selectedManager,
    pythonProvider:
      selectedManager === "conda"
        ? "conda"
        : hasEnvironment
          ? "existing"
          : "uv",
    ...(hasEnvironment ? { pythonExecutable: interpreter } : {}),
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

export function parseManifest(
  content: string,
  allModules?: readonly ProjectModuleDefinition[],
): ProjectManifest &
  Required<Pick<ProjectManifest, "projectManager" | "pythonProvider">> {
  const value = JSON.parse(content) as unknown;
  if (!isProjectManifest(value, allModules)) {
    throw new Error("The Python Project Creator manifest is invalid.");
  }
  return {
    ...value,
    projectManager: value.projectManager ?? "poetry",
    pythonProvider: value.pythonProvider ?? "uv",
  };
}

export function assertCompatiblePyproject(content: string): void {
  if (!hasTomlSection(content, "project")) {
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
  readTomlStringArray(content, "project", "dependencies");
  readTomlStringArray(content, "dependency-groups", "dev");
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

const KNOWN_MODULES = moduleIds;
const TEMPLATE_IDS = templateIds;
function isProjectName(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/.test(value)
  );
}
function isPackageName(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z_][A-Za-z0-9_]*$/.test(value);
}
function validVersion(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value === value.trim() &&
    !validatePythonVersion(value) &&
    value.split(".").every((part) => Number.isSafeInteger(Number(part)))
  );
}
function isProjectManifest(
  value: unknown,
  allModules?: readonly ProjectModuleDefinition[],
): value is ProjectManifest {
  if (
    !isRecord(value) ||
    value.schemaVersion !== 1 ||
    (value.presetVariantId !== undefined &&
      !validPresetVariant(String(value.templateId), value.presetVariantId)) ||
    (value.additionalRequirements !== undefined &&
      !validAdditionalRequirements(value.additionalRequirements)) ||
    (value.ai !== undefined && !validAiOptions(value.ai)) ||
    (value.templateLibraries !== undefined &&
      (!Array.isArray(value.templateLibraries) ||
        !value.templateLibraries.every(
          (id: unknown) => typeof id === "string",
        ) ||
        new Set(value.templateLibraries).size !==
          value.templateLibraries.length)) ||
    (value.templateExample !== undefined &&
      typeof value.templateExample !== "boolean") ||
    (value.editor !== undefined && !isEditorOptions(value.editor)) ||
    (value.pythonProvider !== undefined &&
      ![...managers, "existing"].includes(String(value.pythonProvider))) ||
    (value.pythonExecutable !== undefined &&
      (typeof value.pythonExecutable !== "string" ||
        !(
          win32.isAbsolute(value.pythonExecutable) ||
          posix.isAbsolute(value.pythonExecutable)
        ))) ||
    (value.pythonProvider === "existing" && !value.pythonExecutable) ||
    !compatibleManagers(
      (value.pythonProvider ?? "uv") as import("./models").PythonProvider,
      String(value.projectManager ?? "poetry"),
    ) ||
    (value.projectManager !== undefined &&
      !managers.includes(
        value.projectManager as import("./models").ProjectManager,
      )) ||
    !isProjectName(value.projectName) ||
    !isPackageName(value.packageName) ||
    typeof value.templateId !== "string" ||
    !TEMPLATE_IDS.includes(value.templateId) ||
    typeof value.templateLabel !== "string" ||
    !value.templateLabel.trim() ||
    typeof value.profile !== "string" ||
    !["quick", "standard", "strict", "custom"].includes(value.profile) ||
    !Array.isArray(value.modules) ||
    !validVersion(value.pythonRequested) ||
    (value.localEnvironment !== undefined &&
      typeof value.localEnvironment !== "boolean") ||
    (value.localEnvironment === false
      ? value.pythonResolved !== "" ||
        !value.modules.includes("databricks") ||
        value.pythonExecutable !== undefined ||
        value.pythonProvider !== undefined ||
        value.projectManager !== undefined
      : !validVersion(value.pythonResolved) ||
        value.pythonResolved.split(".").length !== 3 ||
        !versionMatchesRequest(value.pythonResolved, value.pythonRequested))
  )
    return false;
  const known = new Set<string>(
    allModules?.map((module) => module.id) ?? KNOWN_MODULES,
  );
  if (
    !value.modules.every(
      (module) => typeof module === "string" && known.has(module),
    ) ||
    new Set(value.modules).size !== value.modules.length
  )
    return false;
  const selected = new Set(value.modules);
  const requiredByProfile: Record<string, string[]> = {
    quick: ["ruff"],
    standard: ["ruff", "pytest", "pre-commit"],
    strict: ["ruff", "pytest", "mypy", "pre-commit"],
    custom: [],
  };
  if (!requiredByProfile[value.profile].every((module) => selected.has(module)))
    return false;
  const dependencies: ReadonlyArray<readonly [string, readonly string[]]> =
    allModules?.map(
      (module) => [module.id, module.requiresModules] as const,
    ) ?? [
      ["quarto", ["jupyter"]],
      ["pre-commit", ["ruff"]],
    ];
  if (selected.has("pyspark-local") && selected.has("spark-connect"))
    return false;
  if (selected.has("rest-api") && !selected.has("pytest")) return false;
  return dependencies.every(
    ([id, required]) =>
      !selected.has(id) ||
      required.every((dependency) => selected.has(dependency)),
  );
}

function safePackageName(projectName: string): string {
  const value = projectName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return /^[0-9]/.test(value) ? `project_${value}` : value || "project";
}

function lastUriSegment(uri: vscode.Uri): string | undefined {
  return uri.path.split("/").filter(Boolean).at(-1);
}
