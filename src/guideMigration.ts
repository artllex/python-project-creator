import { posix } from "node:path";
import * as vscode from "vscode";
import { guidePaths } from "./guideCatalog";
import type { WorkspaceAccess } from "./filePlan";
export async function migrateLegacyGuides(
  guidesUri: vscode.Uri,
  io: WorkspaceAccess,
): Promise<void> {
  for (const [oldPath, newPath] of Object.entries(guidePaths)) {
    const oldUri = vscode.Uri.joinPath(guidesUri, oldPath),
      newUri = vscode.Uri.joinPath(guidesUri, newPath);
    if (!(await io.uriExists(oldUri))) continue;
    const originalContent = await io.readText(oldUri);
    const content = originalContent.replace(
      /(\]\()([^\s)]+)(\))/g,
      (_match, open: string, href: string, close: string) => {
        if (/^(?:[a-z]+:|#|\/)/i.test(href)) return open + href + close;
        const [file, anchor] = href.split("#");
        const target = posix.normalize(file);
        return (
          open +
          posix.relative(posix.dirname(newPath), guidePaths[target] ?? target) +
          (anchor ? "#" + anchor : "") +
          close
        );
      },
    );
    if (await io.uriExists(newUri)) {
      if ((await io.readText(newUri)) !== content)
        throw new Error(
          `Conflicting guide copies: ${oldPath} and ${newPath}. Both were preserved.`,
        );
    } else {
      await io.createDirectory(
        vscode.Uri.joinPath(guidesUri, newPath.split("/")[0]),
      );
      await io.writeText(newUri, content);
    }
    await io.deleteFile(oldUri);
  }
}
