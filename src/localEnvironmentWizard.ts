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
      { label: "Local Python", kind: vscode.QuickPickItemKind.Separator },
      {
        id: "existing",
        label: "Existing Python",
        detail: "Use an installed interpreter.",
      },
      { label: "", kind: vscode.QuickPickItemKind.Separator },
      ...managers.map((id) => ({
        id,
        label: managerLabel(id),
        detail: "Supply a local Python interpreter.",
      })),
      { label: "Remote compute", kind: vscode.QuickPickItemKind.Separator },
      {
        id: "spark-connect",
        label: "Spark Connect Client",
        detail:
          "Use a local Python client connected to an existing Spark server; no local Java.",
      },
      {
        id: "databricks",
        label: "Databricks",
        detail:
          "Use a workspace; its existing local development setup is preserved for now.",
      },
    ],
    {
      title: "Python Project Creator — Step 5: Execution source",
      ignoreFocusOut: true,
      placeHolder:
        "Enter Python version and select its source; Existing Python uses the interpreter version",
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
  if (!selected?.id) return undefined;
  if (selected.id === "databricks") return { environment: "databricks" };
  const provider = (
    selected.id === "spark-connect" ? "uv" : selected.id
  ) as PythonProvider;
  const executable =
    provider === "existing"
      ? await chooseExecutable(target, "Existing Python interpreter")
      : undefined;
  if (provider === "existing" && !executable) return undefined;
  const pythonVersion =
    (selected as { pythonVersion?: string }).pythonVersion ?? version;
  await saveChoice("python-version", pythonVersion);
  return {
    environment: "local",
    sparkConnect: selected.id === "spark-connect",
    pythonVersion,
    python: { provider, executable },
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
      q.title = "Python Project Creator — Step 6: Package management";
      q.canSelectMany = true;
      // Preserve native separators while the version occupies the filter input.
      // Available in the VS Code QuickPick runtime; older hosts retain their default.
      if ("sortByLabel" in q) Reflect.set(q, "sortByLabel", false);
      q.ignoreFocusOut = true;
      q.placeholder =
        "Select one package manager and optional execution packages";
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
