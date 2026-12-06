import * as vscode from "vscode";

export type ModuleId =
  | "ruff"
  | "pytest"
  | "mypy"
  | "pre-commit"
  | "jupyter"
  | "quarto"
  | "sqlalchemy"
  | "github-actions"
  | "pyspark-local"
  | "spark-connect"
  | "rest-api"
  | "http-client"
  | "smtp-email";

export type ToolingProfile = "quick" | "standard" | "strict" | "custom";

export interface ProjectModuleDefinition {
  id: ModuleId;
  label: string;
  description: string;
  category: "development" | "capability";
  runtimeDependencies: string[];
  devDependencies: string[];
  folders: string[];
  recommendedExtensions: string[];
  requiresModules: ModuleId[];
  requiresGit: boolean;
}

export interface TemplateDefinition {
  id: string;
  label: string;
  description: string;
  recommendedPython: string;
  compatibilityNote?: string;
  quartoRecommended: boolean;
  runtimeDependencies: string[];
  devDependencies: string[];
  folders: string[];
  recommendedExtensions: string[];
  defaultModules: ModuleId[];
}

export interface ProjectActions {
  initializeGit: boolean;
  installPackages: boolean;
  openInVscode: boolean;
}

export type ProjectManager = "uv" | "poetry" | "pdm" | "hatch" | "conda";
export type PythonProvider = ProjectManager | "existing";

export interface ProjectOptions {
  projectManager?: ProjectManager;
  pythonProvider?: PythonProvider;
  pythonExecutable?: string;
  parentUri: vscode.Uri;
  projectName: string;
  packageName: string;
  pythonVersion: string;
  template: TemplateDefinition;
  profile: ToolingProfile;
  modules: ProjectModuleDefinition[];
  actions: ProjectActions;
}

export interface ProjectEnvironmentContext {
  javaHome?: string;
  condaExecutable?: string;
}

export interface ResolvedProjectOptions
  extends ProjectOptions,
    ProjectEnvironmentContext {
  projectManager: ProjectManager;
  pythonProvider: PythonProvider;
  pythonExecutable: string;
}

export interface WindowsTarget {
  kind: "windows";
  projectUri: vscode.Uri;
  projectPath: string;
}

export interface WslTarget {
  kind: "wsl";
  projectUri: vscode.Uri;
  uncPath: string;
  distroName: string;
  linuxPath: string;
}

export type ProjectTarget = WindowsTarget | WslTarget;

export interface PythonRuntime {
  manager: PythonProvider;
  requestedVersion: string;
  resolvedVersion: string;
  executable: string;
}

export interface QuartoRuntime {
  executable: string;
  version: string;
  installedByCreator: boolean;
}

export interface GitRuntime {
  executable: string;
  installedByCreator: boolean;
}

export interface ProcessResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export interface LastSelections {
  projectManager?: ProjectManager;
  pythonProvider?: PythonProvider;
  parentPath?: string;
  templateId?: string;
  pythonVersion?: string;
  profile?: ToolingProfile;
  customDevelopmentModuleIds?: ModuleId[];
  capabilityModuleIds?: ModuleId[];
  initializeGit?: boolean;
  installPackages?: boolean;
  openInVscode?: boolean;
}

export interface ProjectManifest {
  projectManager?: ProjectManager;
  pythonProvider?: PythonProvider;
  pythonExecutable?: string;
  schemaVersion: 1;
  projectName: string;
  packageName: string;
  templateId: string;
  templateLabel: string;
  profile: ToolingProfile;
  modules: ModuleId[];
  pythonRequested: string;
  pythonResolved: string;
}
