export type PythonRequestKind = "minor" | "exact";

export function pythonRequestKind(requestedVersion: string): PythonRequestKind {
  return requestedVersion.split(".").length === 2 ? "minor" : "exact";
}

export function pythonInstallArguments(
  requestedVersion: string,
): string[] {
  const arguments_ = ["python", "install"];
  if (pythonRequestKind(requestedVersion) === "minor") {
    arguments_.push("--upgrade");
  }
  arguments_.push(requestedVersion);
  return arguments_;
}

export function pythonResolutionMessage(
  requestedVersion: string,
): string {
  if (pythonRequestKind(requestedVersion) === "minor") {
    return (
      `Python ${requestedVersion} requested without a patch; ` +
      `uv will upgrade to the latest available ${requestedVersion}.x patch.`
    );
  }
  return `Exact Python version requested: ${requestedVersion}.`;
}

export function versionMatchesRequest(
  actual: string,
  requested: string,
): boolean {
  const requestedParts = requested.split(".");
  const actualParts = actual.split(".");
  return requestedParts.every(
    (part, index) => actualParts[index] === part,
  );
}
