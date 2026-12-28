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
exports.chooseExecutionSource = chooseExecutionSource;
exports.chooseLocalConfiguration = chooseLocalConfiguration;
const vscode = __importStar(require("vscode"));
const wizardNavigation_1 = require("./wizardNavigation");
const executablePicker_1 = require("./executablePicker");
const tooling_1 = require("./tooling");
const moduleSections_1 = require("./moduleSections");
const naming_1 = require("./naming");
async function chooseExecutionSource(target, version = "3.11") {
    const selected = await (0, wizardNavigation_1.quickPick)([
        {
            id: "existing",
            label: "Existing",
            detail: "Use an installed Python interpreter.",
        },
        {
            id: "local",
            label: "Local",
            detail: "Create a local Python environment using the selected Python manager.",
        },
        {
            id: "spark-connect",
            label: "Spark",
            detail: "Use a local Python client connected to an existing Spark server.",
        },
        {
            id: "databricks",
            label: "Databricks",
            detail: "Run code on workspace compute without a local Python environment.",
        },
    ], {
        title: "Python Project Creator - Step 5: Execution environment",
        ignoreFocusOut: true,
        placeHolder: "Select where the program runs",
    });
    if (!selected)
        return undefined;
    if (selected.id === "databricks")
        return { environment: "databricks" };
    if (selected.id === "existing") {
        const executable = await (0, executablePicker_1.chooseExecutable)(target, "Existing Python interpreter");
        return executable
            ? { environment: "local", python: { provider: "existing", executable } }
            : undefined;
    }
    const manager = await (0, wizardNavigation_1.quickPick)(tooling_1.managers.map((id) => ({
        id,
        label: (0, tooling_1.managerLabel)(id),
        detail: "Supply the Python interpreter; choose the library manager in the next step.",
    })), {
        title: "Python Project Creator - Step 6: Python environment manager",
        placeHolder: "Enter Python version and select its environment manager",
        ignoreFocusOut: true,
        versionInput: typeof (0, wizardNavigation_1.readChoice)("python-version") === "string"
            ? (0, wizardNavigation_1.readChoice)("python-version")
            : version,
        validateVersion: naming_1.validatePythonVersion,
    });
    if (!manager)
        return undefined;
    const pythonVersion = manager.pythonVersion ?? version;
    await (0, wizardNavigation_1.saveChoice)("python-version", pythonVersion);
    return {
        environment: "local",
        sparkConnect: selected.id === "spark-connect",
        pythonVersion,
        python: { provider: manager.id },
    };
}
async function chooseLocalConfiguration(provider, version, _modules, _initial = [], fixedVersion, _quarto = false, inspect) {
    const saved = (0, wizardNavigation_1.readChoice)("local-configuration");
    const initialIds = Array.isArray(saved) ? saved : undefined;
    const previousManager = (0, wizardNavigation_1.readChoice)("Python Project Creator — Step 9: Project manager");
    const manager = provider === "conda"
        ? "conda"
        : (initialIds?.find((id) => id.startsWith("manager:"))?.slice(8) ??
            (Array.isArray(previousManager)
                ? previousManager[0]
                : "uv"));
    const infraMemory = (0, wizardNavigation_1.readChoice)("Python Project Creator — Step 6.1: Local execution infrastructure");
    const config = await (0, wizardNavigation_1.customStep)("local-configuration:" + provider, async (previous) => {
        const q = vscode.window.createQuickPick();
        q.title = "Python Project Creator — Step 7: Library manager";
        q.canSelectMany = true;
        // Preserve native separators while the version occupies the filter input.
        // Available in the VS Code QuickPick runtime; older hosts retain their default.
        if ("sortByLabel" in q)
            Reflect.set(q, "sortByLabel", false);
        q.ignoreFocusOut = true;
        q.placeholder =
            "Select the manager for project libraries and dependencies";
        q.value = "";
        let current = previous?.projectManager ?? manager;
        const selected = new Set(previous?.infrastructure ??
            (initialIds
                ? initialIds.filter((id) => !id.startsWith("manager:"))
                : Array.isArray(infraMemory)
                    ? infraMemory
                    : []));
        selected.delete("pyspark-local");
        selected.delete("spark-connect");
        selected.delete("jupyter");
        q.items = [
            {
                label: provider === "conda"
                    ? "Dependency manager — Conda manages both roles"
                    : "Dependency manager",
                id: undefined,
                kind: vscode.QuickPickItemKind.Separator,
            },
            ...(provider === "conda" ? ["conda"] : tooling_1.managers).map((id) => ({
                id: "manager:" + id,
                label: (0, tooling_1.managerLabel)(id),
                detail: {
                    uv: "Fast dependency installation and lockfile management.",
                    poetry: "Manage project dependencies, environments and packaging.",
                    pdm: "Manage PEP 621 projects and dependency lockfiles.",
                    hatch: "Manage project environments and builds.",
                    conda: "Manage Python and native-library environments.",
                }[id],
            })),
        ].map((item) => ({
            ...item,
            alwaysShow: true,
            picked: item.id === "manager:" + current || selected.has(item.id),
        }));
        const paint = () => {
            q.selectedItems = q.items.filter((item) => item.id === "manager:" + current ||
                selected.has(item.id));
        };
        paint();
        q.buttons = (0, wizardNavigation_1.canGoBack)() ? [vscode.QuickInputButtons.Back] : [];
        let back = false, result;
        await new Promise((resolve) => {
            const subs = [
                q.onDidChangeSelection((items) => {
                    const chosenManager = items.find((item) => item.id?.startsWith("manager:") &&
                        item.id !== "manager:" + current) ?? items.find((item) => item.id?.startsWith("manager:"));
                    const nextManager = chosenManager?.id?.slice(8);
                    const nextInfra = new Set(items.flatMap((item) => item.id && moduleSections_1.infrastructureIds.includes(item.id)
                        ? [item.id]
                        : []));
                    const same = nextManager === current &&
                        selected.size === nextInfra.size &&
                        [...selected].every((id) => nextInfra.has(id));
                    if (same)
                        return;
                    current = nextManager;
                    selected.clear();
                    nextInfra.forEach((id) => selected.add(id));
                    if (items.filter((item) => item.id?.startsWith("manager:")).length > 1)
                        paint();
                }),
                q.onDidTriggerButton(() => {
                    back = true;
                    q.hide();
                }),
                q.onDidAccept(() => {
                    const error = (0, naming_1.validatePythonVersion)(fixedVersion ?? version);
                    if (error ||
                        !current ||
                        (selected.has("pyspark-local") && selected.has("spark-connect"))) {
                        q.title = String(error ??
                            (!current
                                ? "Choose one dependency manager"
                                : "Choose only one Spark implementation"));
                        return;
                    }
                    result = {
                        projectManager: current,
                        pythonVersion: fixedVersion ?? version,
                        infrastructure: [...selected],
                    };
                    q.hide();
                }),
                q.onDidHide(() => {
                    subs.forEach((sub) => sub.dispose());
                    q.dispose();
                    resolve();
                }),
            ];
            q.show();
            inspect?.(q);
        });
        if (back)
            (0, wizardNavigation_1.goBack)({
                projectManager: current,
                pythonVersion: fixedVersion ?? version,
                infrastructure: [...selected],
            });
        return result;
    });
    if (config) {
        await (0, wizardNavigation_1.saveChoice)("python-version", config.pythonVersion);
        await (0, wizardNavigation_1.saveChoice)("local-configuration", [
            "manager:" + config.projectManager,
            ...config.infrastructure,
        ]);
    }
    return config;
}
//# sourceMappingURL=localEnvironmentWizard.js.map