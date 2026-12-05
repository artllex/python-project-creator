import type { ProjectManager } from "./models";
export const managers: readonly ProjectManager[] = [
  "uv",
  "poetry",
  "pdm",
  "hatch",
  "conda",
];
export interface ManagerDefinition {
  label: string;
  environmentFolder: string;
  lockFile: string;
  install: string;
}
export const managerDefinitions: Record<ProjectManager, ManagerDefinition> = {
  uv: {
    label: "uv",
    environmentFolder: ".venv",
    lockFile: "uv.lock",
    install: "uv sync",
  },
  poetry: {
    label: "Poetry",
    environmentFolder: ".venv",
    lockFile: "poetry.lock",
    install: "poetry install",
  },
  pdm: {
    label: "PDM",
    environmentFolder: ".venv",
    lockFile: "pdm.lock",
    install: "pdm sync -G :all",
  },
  hatch: {
    label: "Hatch",
    environmentFolder: ".venv",
    lockFile: "pylock.toml",
    install:
      "hatch env lock default\nhatch dep sync\nhatch run python -m pip install --no-deps --editable .",
  },
  conda: {
    label: "Conda",
    environmentFolder: ".conda",
    lockFile: "environment.yml",
    install:
      "conda env update --prefix .conda --file environment.yml\nconda run --no-capture-output --prefix .conda python -m pip install --no-deps --editable .",
  },
};
export const managerLabel = (id: ProjectManager): string =>
  managerDefinitions[id].label;
export const environmentFolder = (id: ProjectManager): string =>
  managerDefinitions[id].environmentFolder;
export const installCommand = (id: ProjectManager): string =>
  managerDefinitions[id].install;
export function compatibleManagers(
  provider: import("./models").PythonProvider,
  manager: string,
): boolean {
  return (provider === "conda") === (manager === "conda");
}
export function addDependencyCommand(
  manager: ProjectManager,
  requirement: string,
  dev = false,
): string {
  if (manager === "uv" || manager === "pdm")
    return `${manager} add ${dev ? "--dev " : ""}${requirement}`;
  if (manager === "poetry")
    return `poetry add ${dev ? "--group dev " : ""}${requirement}`;
  const destination =
    manager === "conda"
      ? "environment.yml"
      : dev
        ? "dependency-groups.dev in pyproject.toml"
        : "project.dependencies in pyproject.toml";
  return `# Add ${requirement} to ${destination}, then run:\n${installCommand(manager)}`;
}
export function runPrefix(manager: ProjectManager): string {
  return manager === "conda"
    ? "conda run --no-capture-output --prefix .conda"
    : `${manager} run`;
}

export function assertToolVersion(
  id: ProjectManager,
  versionOutput: string,
): void {
  if (id !== "hatch") return;
  const version = versionOutput.match(/\b(\d+)\.(\d+)\.(\d+)\b/);
  if (
    !version ||
    Number(version[1]) < 1 ||
    (Number(version[1]) === 1 &&
      (Number(version[2]) < 18 ||
        (Number(version[2]) === 18 && Number(version[3]) < 2)))
  )
    throw new Error(
      "This adapter requires Hatch 1.18.2 or newer for locked environments. Update Hatch or select a compatible executable.",
    );
}
