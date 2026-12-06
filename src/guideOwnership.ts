import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as vscode from "vscode";
import type { WorkspaceAccess } from "./filePlan";

const hash = (value: string) =>
  createHash("sha256").update(value.replace(/\r\n/g, "\n")).digest("hex");
const legacyTemplates = JSON.parse(
  readFileSync(
    join(__dirname, "..", "resources", "guide-baselines.json"),
    "utf8",
  ),
) as Record<string, string>;

// Store ownership outside the readable guides. Unknown or edited files are never adopted.
export class GuideOwnership {
  readonly preserved = new Set<string>();
  private readonly hashes: Record<string, string> = {};
  private constructor(
    private readonly uri: vscode.Uri,
    private readonly io: WorkspaceAccess,
  ) {}
  static async load(
    root: vscode.Uri,
    io: WorkspaceAccess,
  ): Promise<GuideOwnership> {
    const state = new GuideOwnership(
      vscode.Uri.joinPath(
        root,
        ".vscode",
        ".python-project-creator-guides.json",
      ),
      io,
    );
    if (await io.uriExists(state.uri)) {
      let value: unknown;
      try {
        value = JSON.parse(await io.readText(state.uri));
      } catch {
        throw new Error(
          "Invalid guide generation state. Review .vscode/.python-project-creator-guides.json before refreshing.",
        );
      }
      if (!value || typeof value !== "object" || Array.isArray(value))
        throw new Error("Invalid guide generation state.");
      const record = value as { schemaVersion?: unknown; hashes?: unknown };
      if (
        record.schemaVersion !== 1 ||
        !record.hashes ||
        typeof record.hashes !== "object" ||
        Array.isArray(record.hashes)
      )
        throw new Error("Invalid guide generation state.");
      for (const [path, digest] of Object.entries(record.hashes)) {
        if (
          !/^[a-zA-Z0-9_./-]+\.md$/.test(path) ||
          path.startsWith("/") ||
          path.split("/").includes("..") ||
          typeof digest !== "string" ||
          !/^[a-f0-9]{64}$/.test(digest)
        )
          throw new Error("Invalid guide generation state.");
        state.hashes[path] = digest;
      }
    }
    return state;
  }
  canReplace(
    path: string,
    current: string,
    next: string,
    id?: string,
    values: Record<string, string> = {},
  ): boolean {
    if (hash(current) === hash(next) || this.hashes[path] === hash(current))
      return true;
    // Only the exact previously shipped text is eligible for a first upgrade.
    const legacy = id && legacyTemplates[id];
    const replace =
      typeof legacy === "string" &&
      hash(current) ===
        hash(
          legacy.replace(
            /\{\{(\w+)\}\}/g,
            (_match, key: string) => values[key] ?? _match,
          ),
        );
    if (!replace) this.preserved.add(path);
    return replace;
  }
  record(path: string, content: string): void {
    this.hashes[path] = hash(content);
  }
  async save(): Promise<void> {
    await this.io.createDirectory(vscode.Uri.joinPath(this.uri, ".."));
    await this.io.writeText(
      this.uri,
      JSON.stringify({ schemaVersion: 1, hashes: this.hashes }, null, 2) + "\n",
    );
  }
}
