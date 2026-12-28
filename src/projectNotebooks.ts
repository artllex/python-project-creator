import * as vscode from "vscode";
import { win32, posix } from "node:path";
import { createProjectTarget } from "./platform";
import { environmentPython } from "./tooling";
import { parseManifest } from "./projectAdoption";
import { readText, uriExists } from "./workspaceFs";
import { useProjectInterpreter } from "./projectInterpreter";

type Data = Record<string, unknown>;
const record = (value: unknown): Data =>
  value && typeof value === "object" ? (value as Data) : {};
export function notebookMetadata(value: unknown): Data {
  const data = record(value);
  return data.metadata && typeof data.metadata === "object"
    ? record(data.metadata)
    : data;
}
export function pythonNotebook(value: unknown): boolean {
  const data = notebookMetadata(value),
    info = record(data.language_info),
    spec = record(data.kernelspec);
  return [info.name, spec.language].every(
    (language) => !language || language === "python",
  );
}
export function sameInterpreterPath(
  actual: string,
  expected: string,
  windows: boolean,
): boolean {
  const normalize = (path: string) =>
    windows ? win32.normalize(path).toLowerCase() : posix.normalize(path);
  return !!actual && normalize(actual) === normalize(expected);
}
interface JupyterCompatibilityApi {
  ready?: Promise<unknown>;
  openNotebook?(
    uri: vscode.Uri,
    environment: { id: string; path: string },
  ): Promise<unknown>;
}
interface PythonApi {
  environments: {
    resolveEnvironment(
      path: string,
    ): Promise<{ id: string; executable?: { uri?: vscode.Uri } } | undefined>;
  };
}
export async function prepareProjectNotebook(
  notebook: vscode.NotebookDocument,
  output: vscode.OutputChannel,
  state: vscode.Memento,
): Promise<boolean> {
  if (
    !vscode.workspace.isTrusted ||
    notebook.isClosed ||
    notebook.isDirty ||
    notebook.notebookType !== "jupyter-notebook"
  )
    return true;
  const initialVersion = notebook.version;
  const unchanged = () =>
    !notebook.isClosed &&
    !notebook.isDirty &&
    notebook.version === initialVersion;
  const folder =
    vscode.workspace.getWorkspaceFolder(notebook.uri) ??
    (notebook.isUntitled && vscode.workspace.workspaceFolders?.length === 1
      ? vscode.workspace.workspaceFolders[0]
      : undefined);
  if (!folder) return true;
  if (
    vscode.workspace
      .getConfiguration?.("pythonProjectCreator", folder.uri)
      .get<boolean>("notebookAutoSetup", true) === false
  )
    return true;
  const manifestUri = vscode.Uri.joinPath(
    folder.uri,
    ".python-project-creator.json",
  );
  if (!(await uriExists(manifestUri))) return true;
  const manifest = parseManifest(await readText(manifestUri));
  if (!unchanged()) return true;
  if (
    (!manifest.modules.includes("jupyter") &&
      !manifest.modules.includes("databricks")) ||
    !pythonNotebook(notebook.metadata)
  )
    return true;
  if (
    notebook
      .getCells()
      .some(
        (cell) =>
          cell.kind === vscode.NotebookCellKind.Code &&
          !["python", "plaintext"].includes(cell.document.languageId),
      )
  )
    return true;
  if (!unchanged()) return true;
  // Only unassigned/plain cells: never change explicit R/Julia/SQL cells or markdown.
  for (const cell of notebook.getCells()) {
    if (
      cell.kind === vscode.NotebookCellKind.Code &&
      cell.document.languageId === "plaintext"
    )
      await vscode.languages.setTextDocumentLanguage(cell.document, "python");
  }
  // Language defaults also apply to workspace notebooks; local kernel selection does not.
  if (
    manifest.localEnvironment === false ||
    manifest.modules.includes("databricks")
  )
    return true;
  const configuredVersion = notebook.version;
  const metadata = notebookMetadata(notebook.metadata);
  const key = "ppc.notebookKernel:" + notebook.uri.toString();
  // Saved interpreter/kernel provenance belongs to the user, including remote kernels.
  if (
    state.get(key) ||
    record(metadata.vscode).interpreter ||
    metadata.interpreter ||
    record(metadata.kernelspec).metadata ||
    (record(metadata.kernelspec).name &&
      record(metadata.kernelspec).name !== "python3")
  )
    return true;
  if (vscode.window.activeNotebookEditor?.notebook !== notebook) return false;
  const target = createProjectTarget(folder.uri);
  // A Windows UI host cannot select a Linux kernel for a UNC folder.
  if (target.kind === "wsl" && folder.uri.scheme !== "vscode-remote")
    return true;
  const executable = environmentPython(target, manifest.projectManager);
  const interpreterUri =
    target.kind === "wsl"
      ? vscode.Uri.joinPath(
          folder.uri,
          manifest.projectManager === "conda" ? ".conda" : ".venv",
          "bin",
          "python",
        )
      : vscode.Uri.file(executable);
  if (!(await uriExists(interpreterUri))) return false;
  await useProjectInterpreter(output);
  const extension =
    vscode.extensions.getExtension<JupyterCompatibilityApi>(
      "ms-toolsai.jupyter",
    );
  if (!extension) return false;
  const api = await extension.activate();
  if (api.ready) await api.ready;
  // Compatibility adapter: these exports are not in Jupyter's current public API.
  // Check capabilities and decline safely if a later release removes them.
  if (!api.openNotebook) {
    output.appendLine(
      "Jupyter notebook environment selection is unavailable; select the project kernel manually.",
    );
    return true;
  }
  const python = vscode.extensions.getExtension<PythonApi>("ms-python.python");
  if (!python) return false;
  const pythonApi = await python.activate();
  const environment =
    await pythonApi.environments.resolveEnvironment(executable);
  const resolvedPath = environment?.executable?.uri?.fsPath;
  if (
    !environment ||
    !resolvedPath ||
    !sameInterpreterPath(resolvedPath, executable, target.kind === "windows")
  )
    return false;
  if (
    notebook.isClosed ||
    notebook.isDirty ||
    notebook.version !== configuredVersion ||
    vscode.window.activeNotebookEditor?.notebook !== notebook
  )
    return false;
  try {
    await api.openNotebook(notebook.uri, {
      id: environment.id,
      path: resolvedPath,
    });
  } catch (error) {
    output.appendLine(`Notebook kernel is not ready yet: ${String(error)}`);
    return false;
  }
  await state.update(key, executable);
  output.appendLine(
    `Notebook kernel assigned to project Python: ${executable}`,
  );
  return true;
}

// Initialize only newly inserted, empty cells. Typing, saves and language changes
// are not triggers, and this path never selects or installs a kernel.
export async function initializeEmptyNotebookCells(
  notebook: vscode.NotebookDocument,
  cells: readonly vscode.NotebookCell[],
): Promise<void> {
  const eligible = (cell: vscode.NotebookCell) =>
    cell.kind === vscode.NotebookCellKind.Code &&
    cell.document.languageId === "plaintext" &&
    !cell.document.getText().trim() &&
    !record(cell.metadata.vscode).languageId;
  if (
    !vscode.workspace.isTrusted ||
    notebook.isClosed ||
    notebook.notebookType !== "jupyter-notebook" ||
    !pythonNotebook(notebook.metadata) ||
    !cells.some(eligible)
  )
    return;
  const folder =
    vscode.workspace.getWorkspaceFolder(notebook.uri) ??
    (notebook.isUntitled && vscode.workspace.workspaceFolders?.length === 1
      ? vscode.workspace.workspaceFolders[0]
      : undefined);
  if (
    !folder ||
    vscode.workspace
      .getConfiguration("pythonProjectCreator", folder.uri)
      .get<boolean>("notebookAutoSetup", true) === false
  )
    return;
  const uri = vscode.Uri.joinPath(folder.uri, ".python-project-creator.json");
  if (!(await uriExists(uri))) return;
  const manifest = parseManifest(await readText(uri));
  if (!manifest.modules.some((id) => id === "jupyter" || id === "databricks"))
    return;
  for (const cell of cells) {
    if (
      !vscode.workspace.isTrusted ||
      notebook.isClosed ||
      !pythonNotebook(notebook.metadata)
    )
      return;
    if (notebook.getCells().includes(cell) && eligible(cell))
      await vscode.languages.setTextDocumentLanguage(cell.document, "python");
  }
}

export function registerProjectNotebooks(
  context: vscode.ExtensionContext,
  output: vscode.OutputChannel,
): void {
  if (!vscode.workspace.onDidOpenNotebookDocument) return;
  let disposed = false;
  const running = new Set<vscode.NotebookDocument>();
  const timers = new Map<
    vscode.NotebookDocument,
    ReturnType<typeof setTimeout>
  >();
  const schedule = (notebook: vscode.NotebookDocument, attempt = 0): void => {
    if (
      disposed ||
      notebook.isClosed ||
      running.has(notebook) ||
      timers.has(notebook)
    )
      return;
    running.add(notebook);
    void prepareProjectNotebook(notebook, output, context.workspaceState)
      .then((done) => {
        if (!done && attempt >= 5)
          output.appendLine(
            "No project notebook kernel was discovered; check that ipykernel is installed in the project environment.",
          );
        if (!done && attempt < 5 && !disposed && !notebook.isClosed) {
          timers.set(
            notebook,
            setTimeout(
              () => {
                timers.delete(notebook);
                schedule(notebook, attempt + 1);
              },
              1000 * (attempt + 1),
            ),
          );
        }
      })
      .catch((error) => output.appendLine(`Notebook setup: ${String(error)}`))
      .finally(() => running.delete(notebook));
  };
  const initialize = (
    notebook: vscode.NotebookDocument,
    cells: readonly vscode.NotebookCell[],
  ) => {
    void initializeEmptyNotebookCells(notebook, cells).catch((error) =>
      output.appendLine(`Notebook cell language: ${String(error)}`),
    );
  };
  // Text edits, save actions and existing language choices do not trigger defaults.
  if (vscode.workspace.onDidChangeNotebookDocument)
    context.subscriptions.push(
      vscode.workspace.onDidChangeNotebookDocument((event) => {
        const added = event.contentChanges.flatMap((change) => [
          ...change.addedCells,
        ]);
        if (added.length) initialize(event.notebook, added);
      }),
    );
  context.subscriptions.push(
    {
      dispose() {
        disposed = true;
        timers.forEach(clearTimeout);
        timers.clear();
      },
    },
    vscode.workspace.onDidOpenNotebookDocument((notebook) => {
      initialize(notebook, notebook.getCells());
      schedule(notebook);
    }),
    vscode.window.onDidChangeActiveNotebookEditor((editor) => {
      if (editor) schedule(editor.notebook);
    }),
    vscode.workspace.onDidGrantWorkspaceTrust(() =>
      vscode.workspace.notebookDocuments.forEach((notebook) =>
        schedule(notebook),
      ),
    ),
    vscode.extensions.onDidChange(() =>
      vscode.workspace.notebookDocuments.forEach((notebook) =>
        schedule(notebook),
      ),
    ),
  );
  vscode.workspace.notebookDocuments.forEach((notebook) => {
    initialize(notebook, notebook.getCells());
    schedule(notebook);
  });
}
