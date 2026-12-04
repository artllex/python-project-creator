import type { ProjectManager } from "./models";
export const managers: readonly ProjectManager[] = [
  "uv",
  "poetry",
  "pdm",
  "hatch",
  "conda",
];
export const managerLabel = (id: ProjectManager): string =>
  ({ uv: "uv", poetry: "Poetry", pdm: "PDM", hatch: "Hatch", conda: "Conda" })[
    id
  ];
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
