import { win32 } from "node:path";
const normalized = (path: string) =>
  win32
    .normalize(path)
    .replace(/[\\/]+$/, "")
    .toLowerCase();
export function isProjectInterpreterPath(
  path: string | undefined,
  executable: string,
  root: string,
): boolean {
  if (!path) return false;
  const resolved = path.replace(/^\$\{workspaceFolder\}/, root);
  const environment =
    win32.basename(win32.dirname(executable)).toLowerCase() === "scripts"
      ? win32.dirname(win32.dirname(executable))
      : win32.dirname(executable);
  return (
    normalized(resolved) === normalized(executable) ||
    normalized(resolved) === normalized(environment)
  );
}
export function isManualInterpreterSetting(
  path: string | undefined,
  executable: string,
  root: string,
): boolean {
  return Boolean(path && !isProjectInterpreterPath(path, executable, root));
}
