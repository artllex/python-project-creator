import * as vscode from "vscode";
import {
  readText,
  writeText,
  uriExists,
  statIfExists,
  isNotFoundError,
} from "./workspaceFs";

export interface WorkspaceAccess {
  readText(uri: vscode.Uri): Promise<string>;
  writeText(uri: vscode.Uri, content: string): Promise<void>;
  uriExists(uri: vscode.Uri): Promise<boolean>;
  createDirectory(uri: vscode.Uri): Promise<void>;
  deleteFile(uri: vscode.Uri): Promise<void>;
  stat(uri: vscode.Uri): Promise<vscode.FileStat | undefined>;
}
export const workspaceAccess: WorkspaceAccess = {
  deleteFile: async (uri) => {
    await vscode.workspace.fs.delete(uri, {
      recursive: false,
      useTrash: false,
    });
  },
  readText,
  writeText,
  uriExists,
  stat: statIfExists,
  createDirectory: async (uri) => {
    await vscode.workspace.fs.createDirectory(uri);
  },
};
interface FileChange {
  uri: vscode.Uri;
  before: string | undefined;
  after?: string;
  deleted?: boolean;
}

async function optionalText(uri: vscode.Uri): Promise<string | undefined> {
  try {
    return await readText(uri);
  } catch (error) {
    if (isNotFoundError(error)) return undefined;
    throw error;
  }
}

// Planning uses an overlay: later generators see earlier planned files, without touching disk.
export class ProjectFilePlan implements WorkspaceAccess {
  private readonly files = new Map<string, FileChange>();
  private readonly directories = new Map<string, vscode.Uri>();
  private async snapshot(uri: vscode.Uri): Promise<FileChange> {
    const key = uri.toString();
    let file = this.files.get(key);
    if (!file) {
      file = { uri, before: await optionalText(uri) };
      this.files.set(key, file);
    }
    return file;
  }
  async readText(uri: vscode.Uri): Promise<string> {
    const file = await this.snapshot(uri);
    if (file.deleted)
      throw new Error(`Missing project file: ${uri.toString()}`);
    const text = file.after ?? file.before;
    if (text === undefined)
      throw new Error(`Missing project file: ${uri.toString()}`);
    return text;
  }
  async writeText(uri: vscode.Uri, content: string): Promise<void> {
    const file = await this.snapshot(uri);
    file.after = content;
    file.deleted = false;
  }
  async deleteFile(uri: vscode.Uri): Promise<void> {
    (await this.snapshot(uri)).deleted = true;
  }
  async createDirectory(uri: vscode.Uri): Promise<void> {
    this.directories.set(uri.toString(), uri);
  }
  async uriExists(uri: vscode.Uri): Promise<boolean> {
    return (await this.stat(uri)) !== undefined;
  }
  async stat(uri: vscode.Uri): Promise<vscode.FileStat | undefined> {
    const file = this.files.get(uri.toString());
    if (file?.deleted) return undefined;
    const type = this.directories.has(uri.toString())
      ? 2
      : file?.after !== undefined
        ? 1
        : undefined;
    return type === undefined
      ? statIfExists(uri)
      : { type, ctime: 0, mtime: 0, size: 0 };
  }
  async apply(): Promise<void> {
    const files = [...this.files.values()];
    const assertUnchanged = async (file: FileChange) => {
      if ((await optionalText(file.uri)) !== file.before)
        throw new Error(
          `Project file changed during planning; retry after reviewing: ${file.uri.toString()}`,
        );
    };
    // Validate every input before the first write, including README generation state.
    for (const file of files) await assertUnchanged(file);
    const applied: FileChange[] = [];
    try {
      for (const directory of this.directories.values())
        await vscode.workspace.fs.createDirectory(directory);
      for (const file of files) {
        if (
          !file.deleted &&
          (file.after === undefined || file.after === file.before)
        )
          continue;
        await assertUnchanged(file);
        // Include this write in rollback even if a provider fails after partially writing it.
        applied.push(file);
        if (file.deleted)
          await vscode.workspace.fs.delete(file.uri, {
            recursive: false,
            useTrash: false,
          });
        else await writeText(file.uri, file.after!);
      }
    } catch (error) {
      const failures: string[] = [];
      for (const file of applied.reverse()) {
        try {
          const current = await optionalText(file.uri);
          if (current === file.before) continue;
          if (current !== (file.deleted ? undefined : file.after)) {
            failures.push(file.uri.toString());
            continue;
          }
          if (file.before === undefined)
            await vscode.workspace.fs.delete(file.uri, {
              recursive: false,
              useTrash: false,
            });
          else await writeText(file.uri, file.before);
        } catch {
          failures.push(file.uri.toString());
        }
      }
      if (failures.length)
        throw new Error(
          `Project update failed; these files need review: ${failures.join(", ")}`,
          { cause: error },
        );
      throw error;
    }
  }
}
