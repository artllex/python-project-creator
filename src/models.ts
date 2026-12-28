import * as vscode from "vscode";

import type { ModuleId } from "./moduleCatalog";
export type { ModuleId } from "./moduleCatalog";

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
  userPresetId?: string;
  presetVariantId?: string;
  additionalRequirements?: string[];
  defaultCapabilityIds?: ModuleId[];
  ai?: AIOptions;
  selectedLibraryIds?: string[];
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
  generateExample?: boolean;
  initializeGit: boolean;
  installPackages: boolean;
  openInVscode: boolean;
}

export type ProjectManager = "uv" | "poetry" | "pdm" | "hatch" | "conda";
export type PythonProvider = ProjectManager | "existing";

export interface DatabricksOptions {
  bundleName: string;
  workspaceHost?: string;
  target: string;
  extraExcludes: string[];
  examples: boolean;
}

export interface EditorOptions {
  taskIds?: import("./editorTaskCatalog").EditorTaskId[];
  fixOnSave?: boolean;
  formatOnSave: "off" | "format" | "fix";
  documents: boolean;
  web: boolean;
  tasks: boolean;
  debug: boolean;
  typeChecking: boolean;
  extensions: "install" | "recommend";
}

export interface ProjectOptions {
  localEnvironment?: boolean;
  templateUpdate?: boolean;
  editor?: EditorOptions;
  databricks?: DatabricksOptions;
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
  projectManagerExecutable?: string;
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

export interface AIOptions {
  kerasBackend?: "tensorflow" | "torch" | "jax";
  torchIndex?: string;
  tensorflowGpu?: boolean;
  wheelRequirements?: string[];
  wheelTarget?: string;
}

export interface ProjectManifest {
  localEnvironment?: boolean;
  presetVariantId?: string;
  additionalRequirements?: string[];
  ai?: AIOptions;
  templateLibraries?: string[];
  templateExample?: boolean;
  editor?: EditorOptions;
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
