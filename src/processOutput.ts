export function markerPayload(stdout: string, marker: string): string {
  return markerLine(stdout, marker).slice(marker.length);
}

export function markerLine(stdout: string, marker: string): string {
  const lines = stdout
    .split(/\r?\n/)
    .map((value) => value.trim());
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    if (lines[index].startsWith(marker)) {
      return lines[index];
    }
  }
  throw new Error(`Expected process marker '${marker}' was not returned.`);
}

export function lastNonEmptyLine(stdout: string): string {
  const line = lastNonEmptyLineOrUndefined(stdout);
  if (!line) {
    throw new Error("The command did not return a path.");
  }
  return line;
}

export function lastNonEmptyLineOrUndefined(
  stdout: string,
): string | undefined {
  return stdout
    .split(/\r?\n/)
    .map((value) => value.trim())
    .filter(Boolean)
    .at(-1);
}
