import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile, rename, readFile, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as vscode from "vscode";
const root = join(tmpdir(), "python-project-creator-notices"),
  lifetimeMs = 10 * 60_000;
interface Notice {
  version: 1;
  createdAt: number;
  message: string;
}
function file(uri: vscode.Uri, directory: string) {
  const canonical = decodeURIComponent(uri.toString());
  const value =
    uri.scheme === "file" && process.platform === "win32"
      ? canonical.toLowerCase()
      : canonical;
  return join(
    directory,
    createHash("sha256").update(value).digest("hex") + ".json",
  );
}
export async function queueProjectCreatedNotice(
  _context: vscode.ExtensionContext,
  uri: vscode.Uri,
  message: string,
  now = Date.now(),
  directory = root,
): Promise<void> {
  await mkdir(directory, { recursive: true });
  const target = file(uri, directory),
    temporary = target + "." + randomUUID();
  await writeFile(
    temporary,
    JSON.stringify({ version: 1, createdAt: now, message } satisfies Notice),
    { encoding: "utf8", mode: 0o600 },
  );
  await rename(temporary, target);
}
export async function showProjectCreatedNotice(
  _context: vscode.ExtensionContext,
  now = Date.now(),
  directory = root,
): Promise<void> {
  if (vscode.window.state?.focused === false) return;
  for (const folder of vscode.workspace.workspaceFolders ?? []) {
    const source = file(folder.uri, directory),
      claimed = source + "." + randomUUID();
    try {
      await rename(source, claimed);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
      throw error;
    }
    try {
      const notice = JSON.parse(await readFile(claimed, "utf8")) as Notice;
      if (
        notice.version !== 1 ||
        typeof notice.message !== "string" ||
        notice.message.length > 2000 ||
        !Number.isFinite(notice.createdAt) ||
        now < notice.createdAt ||
        now - notice.createdAt > lifetimeMs
      )
        continue;
      void vscode.window.showInformationMessage(notice.message);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    } finally {
      await unlink(claimed).catch(() => {});
    }
  }
}
export function registerProjectCreatedNotice(
  context: vscode.ExtensionContext,
  output: vscode.OutputChannel,
): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const check = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      void showProjectCreatedNotice(context).catch((error) =>
        output.appendLine(`Project success notification: ${String(error)}`),
      );
    }, 750);
  };
  const focus = vscode.window.onDidChangeWindowState?.((state) => {
    if (state.focused) check();
  });
  const folders = vscode.workspace.onDidChangeWorkspaceFolders?.(() => check());
  for (const sub of [focus, folders]) if (sub) context.subscriptions.push(sub);
  context.subscriptions.push({
    dispose() {
      if (timer) clearTimeout(timer);
    },
  });
  check();
}
