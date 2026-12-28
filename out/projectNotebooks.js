"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.notebookMetadata = notebookMetadata;
exports.pythonNotebook = pythonNotebook;
exports.sameInterpreterPath = sameInterpreterPath;
exports.prepareProjectNotebook = prepareProjectNotebook;
exports.initializeEmptyNotebookCells = initializeEmptyNotebookCells;
exports.registerProjectNotebooks = registerProjectNotebooks;
const vscode = __importStar(require("vscode"));
const node_path_1 = require("node:path");
const platform_1 = require("./platform");
const tooling_1 = require("./tooling");
const projectAdoption_1 = require("./projectAdoption");
const workspaceFs_1 = require("./workspaceFs");
const projectInterpreter_1 = require("./projectInterpreter");
const record = (value) => value && typeof value === "object" ? value : {};
function notebookMetadata(value) {
    const data = record(value);
    return data.metadata && typeof data.metadata === "object"
        ? record(data.metadata)
        : data;
}
function pythonNotebook(value) {
    const data = notebookMetadata(value), info = record(data.language_info), spec = record(data.kernelspec);
    return [info.name, spec.language].every((language) => !language || language === "python");
}
function sameInterpreterPath(actual, expected, windows) {
    const normalize = (path) => windows ? node_path_1.win32.normalize(path).toLowerCase() : node_path_1.posix.normalize(path);
    return !!actual && normalize(actual) === normalize(expected);
}
async function prepareProjectNotebook(notebook, output, state) {
    if (!vscode.workspace.isTrusted ||
        notebook.isClosed ||
        notebook.isDirty ||
        notebook.notebookType !== "jupyter-notebook")
        return true;
    const initialVersion = notebook.version;
    const unchanged = () => !notebook.isClosed &&
        !notebook.isDirty &&
        notebook.version === initialVersion;
    const folder = vscode.workspace.getWorkspaceFolder(notebook.uri) ??
        (notebook.isUntitled && vscode.workspace.workspaceFolders?.length === 1
            ? vscode.workspace.workspaceFolders[0]
            : undefined);
    if (!folder)
        return true;
    if (vscode.workspace
        .getConfiguration?.("pythonProjectCreator", folder.uri)
        .get("notebookAutoSetup", true) === false)
        return true;
    const manifestUri = vscode.Uri.joinPath(folder.uri, ".python-project-creator.json");
    if (!(await (0, workspaceFs_1.uriExists)(manifestUri)))
        return true;
    const manifest = (0, projectAdoption_1.parseManifest)(await (0, workspaceFs_1.readText)(manifestUri));
    if (!unchanged())
        return true;
    if ((!manifest.modules.includes("jupyter") &&
        !manifest.modules.includes("databricks")) ||
        !pythonNotebook(notebook.metadata))
        return true;
    if (notebook
        .getCells()
        .some((cell) => cell.kind === vscode.NotebookCellKind.Code &&
        !["python", "plaintext"].includes(cell.document.languageId)))
        return true;
    if (!unchanged())
        return true;
    // Only unassigned/plain cells: never change explicit R/Julia/SQL cells or markdown.
    for (const cell of notebook.getCells()) {
        if (cell.kind === vscode.NotebookCellKind.Code &&
            cell.document.languageId === "plaintext")
            await vscode.languages.setTextDocumentLanguage(cell.document, "python");
    }
    // Language defaults also apply to workspace notebooks; local kernel selection does not.
    if (manifest.localEnvironment === false ||
        manifest.modules.includes("databricks"))
        return true;
    const configuredVersion = notebook.version;
    const metadata = notebookMetadata(notebook.metadata);
    const key = "ppc.notebookKernel:" + notebook.uri.toString();
    // Saved interpreter/kernel provenance belongs to the user, including remote kernels.
    if (state.get(key) ||
        record(metadata.vscode).interpreter ||
        metadata.interpreter ||
        record(metadata.kernelspec).metadata ||
        (record(metadata.kernelspec).name &&
            record(metadata.kernelspec).name !== "python3"))
        return true;
    if (vscode.window.activeNotebookEditor?.notebook !== notebook)
        return false;
    const target = (0, platform_1.createProjectTarget)(folder.uri);
    // A Windows UI host cannot select a Linux kernel for a UNC folder.
    if (target.kind === "wsl" && folder.uri.scheme !== "vscode-remote")
        return true;
    const executable = (0, tooling_1.environmentPython)(target, manifest.projectManager);
    const interpreterUri = target.kind === "wsl"
        ? vscode.Uri.joinPath(folder.uri, manifest.projectManager === "conda" ? ".conda" : ".venv", "bin", "python")
        : vscode.Uri.file(executable);
    if (!(await (0, workspaceFs_1.uriExists)(interpreterUri)))
        return false;
    await (0, projectInterpreter_1.useProjectInterpreter)(output);
    const extension = vscode.extensions.getExtension("ms-toolsai.jupyter");
    if (!extension)
        return false;
    const api = await extension.activate();
    if (api.ready)
        await api.ready;
    // Compatibility adapter: these exports are not in Jupyter's current public API.
    // Check capabilities and decline safely if a later release removes them.
    if (!api.openNotebook) {
        output.appendLine("Jupyter notebook environment selection is unavailable; select the project kernel manually.");
        return true;
    }
    const python = vscode.extensions.getExtension("ms-python.python");
    if (!python)
        return false;
    const pythonApi = await python.activate();
    const environment = await pythonApi.environments.resolveEnvironment(executable);
    const resolvedPath = environment?.executable?.uri?.fsPath;
    if (!environment ||
        !resolvedPath ||
        !sameInterpreterPath(resolvedPath, executable, target.kind === "windows"))
        return false;
    if (notebook.isClosed ||
        notebook.isDirty ||
        notebook.version !== configuredVersion ||
        vscode.window.activeNotebookEditor?.notebook !== notebook)
        return false;
    try {
        await api.openNotebook(notebook.uri, {
            id: environment.id,
            path: resolvedPath,
        });
    }
    catch (error) {
        output.appendLine(`Notebook kernel is not ready yet: ${String(error)}`);
        return false;
    }
    await state.update(key, executable);
    output.appendLine(`Notebook kernel assigned to project Python: ${executable}`);
    return true;
}
// Initialize only newly inserted, empty cells. Typing, saves and language changes
// are not triggers, and this path never selects or installs a kernel.
async function initializeEmptyNotebookCells(notebook, cells) {
    const eligible = (cell) => cell.kind === vscode.NotebookCellKind.Code &&
        cell.document.languageId === "plaintext" &&
        !cell.document.getText().trim() &&
        !record(cell.metadata.vscode).languageId;
    if (!vscode.workspace.isTrusted ||
        notebook.isClosed ||
        notebook.notebookType !== "jupyter-notebook" ||
        !pythonNotebook(notebook.metadata) ||
        !cells.some(eligible))
        return;
    const folder = vscode.workspace.getWorkspaceFolder(notebook.uri) ??
        (notebook.isUntitled && vscode.workspace.workspaceFolders?.length === 1
            ? vscode.workspace.workspaceFolders[0]
            : undefined);
    if (!folder ||
        vscode.workspace
            .getConfiguration("pythonProjectCreator", folder.uri)
            .get("notebookAutoSetup", true) === false)
        return;
    const uri = vscode.Uri.joinPath(folder.uri, ".python-project-creator.json");
    if (!(await (0, workspaceFs_1.uriExists)(uri)))
        return;
    const manifest = (0, projectAdoption_1.parseManifest)(await (0, workspaceFs_1.readText)(uri));
    if (!manifest.modules.some((id) => id === "jupyter" || id === "databricks"))
        return;
    for (const cell of cells) {
        if (!vscode.workspace.isTrusted ||
            notebook.isClosed ||
            !pythonNotebook(notebook.metadata))
            return;
        if (notebook.getCells().includes(cell) && eligible(cell))
            await vscode.languages.setTextDocumentLanguage(cell.document, "python");
    }
}
function registerProjectNotebooks(context, output) {
    if (!vscode.workspace.onDidOpenNotebookDocument)
        return;
    let disposed = false;
    const running = new Set();
    const timers = new Map();
    const schedule = (notebook, attempt = 0) => {
        if (disposed ||
            notebook.isClosed ||
            running.has(notebook) ||
            timers.has(notebook))
            return;
        running.add(notebook);
        void prepareProjectNotebook(notebook, output, context.workspaceState)
            .then((done) => {
            if (!done && attempt >= 5)
                output.appendLine("No project notebook kernel was discovered; check that ipykernel is installed in the project environment.");
            if (!done && attempt < 5 && !disposed && !notebook.isClosed) {
                timers.set(notebook, setTimeout(() => {
                    timers.delete(notebook);
                    schedule(notebook, attempt + 1);
                }, 1000 * (attempt + 1)));
            }
        })
            .catch((error) => output.appendLine(`Notebook setup: ${String(error)}`))
            .finally(() => running.delete(notebook));
    };
    const initialize = (notebook, cells) => {
        void initializeEmptyNotebookCells(notebook, cells).catch((error) => output.appendLine(`Notebook cell language: ${String(error)}`));
    };
    // Text edits, save actions and existing language choices do not trigger defaults.
    if (vscode.workspace.onDidChangeNotebookDocument)
        context.subscriptions.push(vscode.workspace.onDidChangeNotebookDocument((event) => {
            const added = event.contentChanges.flatMap((change) => [
                ...change.addedCells,
            ]);
            if (added.length)
                initialize(event.notebook, added);
        }));
    context.subscriptions.push({
        dispose() {
            disposed = true;
            timers.forEach(clearTimeout);
            timers.clear();
        },
    }, vscode.workspace.onDidOpenNotebookDocument((notebook) => {
        initialize(notebook, notebook.getCells());
        schedule(notebook);
    }), vscode.window.onDidChangeActiveNotebookEditor((editor) => {
        if (editor)
            schedule(editor.notebook);
    }), vscode.workspace.onDidGrantWorkspaceTrust(() => vscode.workspace.notebookDocuments.forEach((notebook) => schedule(notebook))), vscode.extensions.onDidChange(() => vscode.workspace.notebookDocuments.forEach((notebook) => schedule(notebook))));
    vscode.workspace.notebookDocuments.forEach((notebook) => {
        initialize(notebook, notebook.getCells());
        schedule(notebook);
    });
}
//# sourceMappingURL=projectNotebooks.js.map