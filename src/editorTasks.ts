import { editorTaskCatalog } from "./editorTaskCatalog";
import type {
  ProjectOptions,
  ProjectTarget,
  ProjectEnvironmentContext,
} from "./models";
import { environmentFolder } from "./managerPolicy";
import {
  parseJsoncObject,
  jsoncEntryHashes,
  mergeJsoncDefaults,
  mergeJsoncNamedEntries,
} from "./jsoncDocument";
import { WorkspaceAccess } from "./filePlan";
import * as vscode from "vscode";

type Task = Record<string, unknown> & { label: string };

export function editorTasks(
  target: ProjectTarget,
  options: ProjectOptions & ProjectEnvironmentContext,
): Task[] {
  if (!options.editor?.tasks || options.localEnvironment === false) return [];
  const manager = options.projectManager ?? "poetry";
  const env = environmentFolder(manager);
  const python =
    target.kind === "wsl"
      ? `${target.linuxPath}/${env}/bin/python`
      : `\${workspaceFolder}/${env}/${manager === "conda" ? "python.exe" : "Scripts/python.exe"}`;
  const tasks: Task[] = [];
  const add = (
    name: string,
    command: string,
    args: string[],
    check = false,
  ): string => {
    const label = `PPC: ${name}`;
    tasks.push({
      label,
      type: "process",
      command,
      args,
      options: {
        cwd: "${workspaceFolder}",
        ...(options.template.ai?.kerasBackend
          ? { env: { KERAS_BACKEND: options.template.ai.kerasBackend } }
          : {}),
      },
      problemMatcher: [],
      ...(check ? { group: "test" } : {}),
      ...(target.kind === "wsl"
        ? {
            windows: {
              command: "wsl.exe",
              args: [
                "--distribution",
                target.distroName,
                "--cd",
                target.linuxPath,
                "--exec",
                command,
                ...args,
              ],
            },
          }
        : {}),
    });
    return label;
  };
  const tool = options.projectManagerExecutable ?? manager;
  const syncArgs: Record<string, string[]> = {
    uv: ["sync", "--locked", "--all-groups"],
    poetry: ["install"],
    pdm: ["sync", "-G", ":all"],
    hatch: ["dep", "sync"],
    conda: ["env", "update", "--prefix", ".conda", "--file", "environment.yml"],
  };
  const sync = add("Synchronize dependencies", tool, syncArgs[manager]);
  if (manager === "hatch" || manager === "conda") {
    const install = add("Install project package", python, [
      "-m",
      "pip",
      "install",
      "--no-deps",
      "--editable",
      ".",
    ]);
    tasks.push({
      label: "PPC: Install dependencies",
      dependsOrder: "sequence",
      dependsOn: [sync, install],
      problemMatcher: [],
    });
  }
  const checks: string[] = [];
  const selected = new Set(options.modules.map((m) => m.id));
  if (selected.has("ruff")) {
    checks.push(add("Ruff lint", python, ["-m", "ruff", "check", "."], true));
    checks.push(
      add(
        "Check formatting",
        python,
        ["-m", "ruff", "format", "--check", "."],
        true,
      ),
    );
    add("Format", python, ["-m", "ruff", "format", "."]);
  }
  if (selected.has("pytest"))
    checks.push(add("Tests", python, ["-m", "pytest"], true));
  if (selected.has("mypy"))
    checks.push(
      add(
        "Type checks",
        python,
        ["-m", "mypy", `src/${options.packageName}`],
        true,
      ),
    );
  if (options.template.id === "package")
    add("Build package", python, ["-m", "build"]);
  if (checks.length)
    tasks.push({
      label: "PPC: Check all",
      dependsOrder: "sequence",
      dependsOn: checks,
      problemMatcher: [],
      group: "test",
    });
  const wanted = new Set(
    options.editor.taskIds ?? editorTaskCatalog.map((entry) => entry.id),
  );
  const allowed = new Set(
    editorTaskCatalog
      .filter((entry) => wanted.has(entry.id))
      .map((entry) => entry.label as string),
  );
  if (
    allowed.has("PPC: Install dependencies") &&
    tasks.some((task) => task.label === "PPC: Install dependencies")
  ) {
    allowed.add("PPC: Synchronize dependencies");
    allowed.add("PPC: Install project package");
  }
  const filtered = tasks.filter((task) => allowed.has(task.label));
  const all = filtered.find((task) => task.label === "PPC: Check all");
  if (all)
    all.dependsOn = (all.dependsOn as string[]).filter((label) =>
      allowed.has(label),
    );
  return filtered
    .filter((task) => task !== all || (all.dependsOn as string[]).length > 0)
    .map((task) => ({
      ...task,
      detail: editorTaskCatalog.find((entry) => entry.label === task.label)!
        .detail,
    }));
}

export function editorLaunch(
  options: ProjectOptions,
): Record<string, unknown>[] {
  return options.localEnvironment !== false && options.editor?.debug
    ? [
        {
          name: "PPC: Python current file",
          type: "debugpy",
          request: "launch",
          program: "${file}",
          cwd: "${workspaceFolder}",
          console: "integratedTerminal",
          justMyCode: true,
          ...(options.template.ai?.kerasBackend
            ? { env: { KERAS_BACKEND: options.template.ai.kerasBackend } }
            : {}),
        },
      ]
    : [];
}

export async function planEditorFiles(
  target: ProjectTarget,
  options: ProjectOptions & ProjectEnvironmentContext,
  io: WorkspaceAccess,
): Promise<void> {
  if (!options.editor?.tasks && !options.editor?.debug) return;
  const stateUri = vscode.Uri.joinPath(
    target.projectUri,
    ".vscode",
    ".python-project-creator-editor.json",
  );
  const state: Record<string, unknown> = (await io.uriExists(stateUri))
    ? parseJsoncObject(await io.readText(stateUri))
    : { schemaVersion: 1 };
  if (state.schemaVersion !== 1)
    throw new Error("Invalid editor generation state.");
  for (const [file, version, key, entries, identity] of [
    ["tasks.json", "2.0.0", "tasks", editorTasks(target, options), "label"],
    ["launch.json", "0.2.0", "configurations", editorLaunch(options), "name"],
  ] as const) {
    if (!entries.length) continue;
    const uri = vscode.Uri.joinPath(target.projectUri, ".vscode", file);
    const exists = await io.uriExists(uri);
    const current = exists ? await io.readText(uri) : "{}\n";
    const existingVersion = parseJsoncObject(current).version;
    if (existingVersion !== undefined && existingVersion !== version)
      throw new Error(
        `Unsupported ${file} version; no configuration was updated.`,
      );
    const owned = state[file] ?? {};
    if (
      !owned ||
      typeof owned !== "object" ||
      Array.isArray(owned) ||
      Object.values(owned).some(
        (hash) => typeof hash !== "string" || !/^[a-f0-9]{64}$/.test(hash),
      )
    )
      throw new Error("Invalid editor entry ownership state.");
    const previousHashes = jsoncEntryHashes(current, key, identity);
    let updated = mergeJsoncNamedEntries(
      mergeJsoncDefaults(current, { version }),
      key,
      identity,
      entries,
      owned as Record<string, string>,
    );
    if (!exists)
      updated = JSON.stringify({ version, [key]: entries }, null, 2) + "\n";
    const hashes = jsoncEntryHashes(updated, key, identity);
    // Record only newly added entries and entries already owned without manual changes.
    state[file] = Object.fromEntries(
      entries.flatMap((entry) => {
        const name = entry[identity] as string;
        return !previousHashes[name] ||
          previousHashes[name] === (owned as Record<string, string>)[name]
          ? [[name, hashes[name]]]
          : [];
      }),
    );
    if (updated !== current) await io.writeText(uri, updated);
  }
  await io.writeText(stateUri, JSON.stringify(state, null, 2) + "\n");
}
