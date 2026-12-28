import * as vscode from "vscode";
import {
  quickPick,
  customStep,
  canGoBack,
  goBack,
  readChoice,
  saveChoice,
} from "./wizardNavigation";
import { chooseExecutable } from "./executablePicker";
import { managers, managerLabel } from "./tooling";
import { infrastructureIds } from "./moduleSections";
import { validatePythonVersion } from "./naming";
import type {
  ProjectTarget,
  PythonProvider,
  ProjectManager,
  ModuleId,
  ProjectModuleDefinition,
} from "./models";
export interface ExecutionSource {
  environment: "local" | "databricks";
  sparkConnect?: boolean;
  pythonVersion?: string;
  python?: { provider: PythonProvider; executable?: string };
}
export async function chooseExecutionSource(
  target: ProjectTarget,
  version = "3.11",
): Promise<ExecutionSource | undefined> {
  const selected = await quickPick(
    [
      {
        id: "existing",
        label: "Existing",
        detail: "Use an installed Python interpreter.",
      },
      {
        id: "local",
        label: "Local",
        detail:
          "Create a local Python environment using the selected Python manager.",
      },
      {
        id: "spark-connect",
        label: "Spark",
        detail:
          "Use a local Python client connected to an existing Spark server.",
      },
      {
        id: "databricks",
        label: "Databricks",
        detail:
          "Run code on workspace compute without a local Python environment.",
      },
    ],
    {
      title: "Python Project Creator - Step 5: Execution environment",
      ignoreFocusOut: true,
      placeHolder: "Select where the program runs",
    },
  );
  if (!selected) return undefined;
  if (selected.id === "databricks") return { environment: "databricks" };
  if (selected.id === "existing") {
    const executable = await chooseExecutable(
      target,
      "Existing Python interpreter",
    );
    return executable
      ? { environment: "local", python: { provider: "existing", executable } }
      : undefined;
  }
  const manager = await quickPick(
    managers.map((id) => ({
      id,
      label: managerLabel(id),
      detail:
        "Supply the Python interpreter; choose the library manager in the next step.",
    })),
    {
      title: "Python Project Creator - Step 6: Python environment manager",
      placeHolder: "Enter Python version and select its environment manager",
      ignoreFocusOut: true,
      versionInput:
        typeof readChoice("python-version") === "string"
          ? readChoice("python-version")
          : version,
      validateVersion: validatePythonVersion,
    } as vscode.QuickPickOptions & {
      canPickMany: false;
      versionInput: unknown;
      validateVersion: typeof validatePythonVersion;
    },
  );
  if (!manager) return undefined;
  const pythonVersion =
    (manager as { pythonVersion?: string }).pythonVersion ?? version;
  await saveChoice("python-version", pythonVersion);
  return {
    environment: "local",
    sparkConnect: selected.id === "spark-connect",
    pythonVersion,
    python: { provider: manager.id },
  };
}
export interface LocalConfiguration {
  projectManager: ProjectManager;
  pythonVersion: string;
  infrastructure: ModuleId[];
}
export async function chooseLocalConfiguration(
  provider: PythonProvider,
  version: string,
  _modules: readonly ProjectModuleDefinition[],
  _initial: readonly ModuleId[] = [],
  fixedVersion?: string,
  _quarto = false,
  inspect?: (
    picker: vscode.QuickPick<vscode.QuickPickItem & { id?: string }>,
  ) => void,
): Promise<LocalConfiguration | undefined> {
  const saved = readChoice("local-configuration");
  const initialIds = Array.isArray(saved) ? saved : undefined;
  const previousManager = readChoice(
    "Python Project Creator — Step 9: Project manager",
  );
  const manager =
    provider === "conda"
      ? "conda"
      : ((initialIds?.find((id) => id.startsWith("manager:"))?.slice(8) ??
          (Array.isArray(previousManager)
            ? previousManager[0]
            : "uv")) as ProjectManager);
  const infraMemory = readChoice(
    "Python Project Creator — Step 6.1: Local execution infrastructure",
  );
  const config = await customStep<LocalConfiguration | undefined>(
    "local-configuration:" + provider,
    async (previous) => {
      const q = vscode.window.createQuickPick<
        vscode.QuickPickItem & { id?: string }
      >();
      q.title = "Python Project Creator — Step 7: Library manager";
      q.canSelectMany = true;
      // Preserve native separators while the version occupies the filter input.
      // Available in the VS Code QuickPick runtime; older hosts retain their default.
      if ("sortByLabel" in q) Reflect.set(q, "sortByLabel", false);
      q.ignoreFocusOut = true;
      q.placeholder =
        "Select the manager for project libraries and dependencies";
      q.value = "";
      let current = previous?.projectManager ?? manager;
      const selected = new Set<ModuleId>(
        previous?.infrastructure ??
          (initialIds
            ? (initialIds.filter(
                (id) => !id.startsWith("manager:"),
              ) as ModuleId[])
            : Array.isArray(infraMemory)
              ? (infraMemory as ModuleId[])
              : []),
      );
      selected.delete("pyspark-local");
      selected.delete("spark-connect");
      selected.delete("jupyter");
      q.items = [
        {
          label:
            provider === "conda"
              ? "Dependency manager — Conda manages both roles"
              : "Dependency manager",
          id: undefined,
          kind: vscode.QuickPickItemKind.Separator,
        },
        ...(provider === "conda" ? ["conda" as const] : managers).map((id) => ({
          id: "manager:" + id,
          label: managerLabel(id),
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
        picked:
          item.id === "manager:" + current || selected.has(item.id as ModuleId),
      }));
      const paint = () => {
        q.selectedItems = q.items.filter(
          (item) =>
            item.id === "manager:" + current ||
            selected.has(item.id as ModuleId),
        );
      };
      paint();
      q.buttons = canGoBack() ? [vscode.QuickInputButtons.Back] : [];
      let back = false,
        result: LocalConfiguration | undefined;
      await new Promise<void>((resolve) => {
        const subs = [
          q.onDidChangeSelection((items) => {
            const chosenManager =
              items.find(
                (item) =>
                  item.id?.startsWith("manager:") &&
                  item.id !== "manager:" + current,
              ) ?? items.find((item) => item.id?.startsWith("manager:"));
            const nextManager = chosenManager?.id?.slice(8) as ProjectManager;
            const nextInfra = new Set(
              items.flatMap((item) =>
                item.id && infrastructureIds.includes(item.id as ModuleId)
                  ? [item.id as ModuleId]
                  : [],
              ),
            );

            const same =
              nextManager === current &&
              selected.size === nextInfra.size &&
              [...selected].every((id) => nextInfra.has(id));
            if (same) return;
            current = nextManager;
            selected.clear();
            nextInfra.forEach((id) => selected.add(id));
            if (
              items.filter((item) => item.id?.startsWith("manager:")).length > 1
            )
              paint();
          }),
          q.onDidTriggerButton(() => {
            back = true;
            q.hide();
          }),
          q.onDidAccept(() => {
            const error = validatePythonVersion(fixedVersion ?? version);
            if (
              error ||
              !current ||
              (selected.has("pyspark-local") && selected.has("spark-connect"))
            ) {
              q.title = String(
                error ??
                  (!current
                    ? "Choose one dependency manager"
                    : "Choose only one Spark implementation"),
              );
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
        goBack({
          projectManager: current,
          pythonVersion: fixedVersion ?? version,
          infrastructure: [...selected],
        });
      return result;
    },
  );
  if (config) {
    await saveChoice("python-version", config.pythonVersion);
    await saveChoice("local-configuration", [
      "manager:" + config.projectManager,
      ...config.infrastructure,
    ]);
  }
  return config;
}
