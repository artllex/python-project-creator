import { mapConcurrent } from "./asyncPool";
import * as vscode from "vscode";
import { ProcessExecutionError } from "./processRunner";
import type { parse as ParseToml } from "smol-toml" with { "resolution-mode": "import" };
const { parse }: { parse: typeof ParseToml } = require("smol-toml");
import { parseDocument, isMap, isSeq } from "yaml";
import { ProjectOptions, ProjectTarget, PythonRuntime } from "./models";
import { projectPath, runTarget } from "./tooling";
import { readText, writeText, uriExists } from "./workspaceFs";
import { dependencyName } from "./tomlDocument";

export function nativeRequirement(value: string): string | undefined {
  const match =
    /^([a-zA-Z0-9][a-zA-Z0-9._-]*)(\s*(?:[<>=!~]=?\s*\d[^;@\[\] ]*(?:\s*,\s*[<>=!~]=?\s*\d[^;@\[\] ]*)*)?)$/.exec(
      value.trim(),
    );
  const names: Record<string, string> = { build: "python-build" };
  return match
    ? (names[match[1].toLowerCase()] ?? match[1]) + match[2].replace(/\s/g, "")
    : undefined;
}

export function condaRequirements(pyproject: string): string[] {
  const parsed = parse(pyproject) as unknown as {
    project: { dependencies: string[] };
    "dependency-groups": Record<
      string,
      Array<string | { "include-group": string }>
    >;
  };
  const groups = parsed["dependency-groups"] ?? {};
  function expand(name: string, seen: string[]): string[] {
    if (seen.includes(name))
      throw new Error("Cyclic dependency group in Conda configuration.");
    if (!Array.isArray(groups[name]))
      throw new Error("Missing dependency group: " + name);
    return groups[name].flatMap((item) => {
      if (typeof item === "string") return [item];
      if (item && typeof item["include-group"] === "string")
        return expand(item["include-group"], [...seen, name]);
      throw new Error(
        "Unsupported dependency group entry in Conda configuration.",
      );
    });
  }
  return [...parsed.project.dependencies, ...expand("dev", [])];
}

export function validateCondaSpecification(
  current: string,
  resolvedVersion: string,
) {
  const doc = parseDocument(current, { uniqueKeys: true });
  if (doc.errors.length || !isMap(doc.contents))
    throw new Error(
      "Invalid environment.yml; no environment configuration was overwritten.",
    );
  const dependencies = doc.get("dependencies", true);
  if (!isSeq(dependencies))
    throw new Error("environment.yml must contain a dependencies sequence.");
  const channels = doc.get("channels");
  if (
    !isSeq(channels) ||
    channels.items.some((item) => String(item) !== "conda-forge")
  )
    throw new Error(
      "This Conda adapter currently requires the explicit conda-forge channel. Existing channels were preserved; reconcile them before retrying.",
    );
  const existing = new Set(
    dependencies.items
      .filter((item) => !isMap(item))
      .map((item) =>
        String(item)
          .split(/[=<>!\s]/)[0]
          .toLowerCase()
          .replace(/[-_.]+/g, "-"),
      ),
  );
  for (const item of dependencies.items) {
    if (isMap(item) && item.has("pip")) {
      const pip = item.get("pip", true);
      if (!isSeq(pip))
        throw new Error("Invalid pip dependency list in environment.yml.");
      for (const dependency of pip.items) {
        const name = dependencyName(String(dependency));
        if (name) existing.add(name);
      }
    }
  }
  const variables = doc.get("variables", true);
  if (variables !== undefined && !isMap(variables))
    throw new Error("environment.yml variables must be a mapping.");
  if (
    isMap(variables) &&
    variables.has("PYTHONNOUSERSITE") &&
    String(variables.get("PYTHONNOUSERSITE")) !== "1"
  )
    throw new Error(
      "Conda requires PYTHONNOUSERSITE=1 to isolate user packages. Existing setting was preserved.",
    );
  doc.setIn(["variables", "PYTHONNOUSERSITE"], "1");
  const pythonSpec = dependencies.items
    .filter((item) => !isMap(item))
    .map(String)
    .find((item) => /^python(?:[=<>! ]|$)/.test(item));
  if (
    pythonSpec &&
    pythonSpec.replace(/\s/g, "") !== `python=${resolvedVersion}`
  )
    throw new Error(
      "Conda Python pin differs from the project manifest. Reconcile environment.yml first.",
    );
  if (!existing.has("python")) dependencies.add(`python=${resolvedVersion}`);
  if (!existing.has("pip")) dependencies.add("pip");
  return { doc, dependencies, existing };
}

export async function planCondaSpecification(
  current: string,
  requirements: readonly string[],
  resolvedVersion: string,
  isAvailable: (requirement: string) => Promise<boolean>,
  approvePyPi: (requirements: string[]) => Promise<boolean>,
): Promise<string> {
  const { doc, dependencies, existing } = validateCondaSpecification(
    current,
    resolvedVersion,
  );
  const pyPI: string[] = [];
  const pending: Array<{ requirement: string; native?: string }> = [];
  for (const requirement of requirements) {
    const name = dependencyName(requirement);
    if (!name) throw new Error(`Unsupported dependency: ${requirement}`);
    const native = nativeRequirement(requirement);
    const nativeName = native
      ?.split(/[=<>!\s]/)[0]
      .toLowerCase()
      .replace(/[-_.]+/g, "-");
    if (existing.has(name) || (nativeName && existing.has(nativeName)))
      continue; // User-managed constraints take precedence.
    pending.push({ requirement, native });
    existing.add(name);
  }
  // Only metadata searches run concurrently; package installation and file changes remain ordered.
  const available = await mapConcurrent(pending, 3, (entry) =>
    entry.native ? isAvailable(entry.native) : Promise.resolve(false),
  );
  pending.forEach((entry, index) => {
    if (available[index]) dependencies.add(entry.native!);
    else pyPI.push(entry.requirement);
  });
  if (pyPI.length) {
    const approved = await approvePyPi(pyPI);
    if (!approved)
      throw new Error(
        "PyPI fallback was not approved. Conda configuration was not changed.",
      );
    let pipMap = dependencies.items.find(
      (item) => isMap(item) && item.has("pip"),
    );
    if (!pipMap) {
      dependencies.add(doc.createNode({ pip: [] }));
      pipMap = dependencies.items.at(-1);
    }
    if (!isMap(pipMap) || !isSeq(pipMap.get("pip", true)))
      throw new Error("Invalid pip dependency list in environment.yml.");
    const sequence = pipMap.get(
      "pip",
      true,
    ) as unknown as import("yaml").YAMLSeq;
    const names = new Set(
      sequence.items.map((item) => dependencyName(String(item))),
    );
    for (const requirement of pyPI)
      if (!names.has(dependencyName(requirement))) sequence.add(requirement);
  }
  return doc.toString();
}

export async function createCondaEnvironment(
  options: ProjectOptions,
  target: ProjectTarget,
  runtime: PythonRuntime,
  executable: string,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  const root = target.projectUri;
  const pyproject = await readText(vscode.Uri.joinPath(root, "pyproject.toml"));
  const requirements = condaRequirements(pyproject);
  const uri = vscode.Uri.joinPath(root, "environment.yml");
  const current = (await uriExists(uri))
    ? await readText(uri)
    : "channels:\n  - conda-forge\ndependencies: []\n";
  const run = (args: string[]) =>
    runTarget(target, executable, args, output, token, projectPath(target));
  const planned = await planCondaSpecification(
    current,
    requirements,
    runtime.resolvedVersion,
    async (requirement) => {
      try {
        const found = JSON.parse(
          (
            await run([
              "search",
              "--json",
              "--override-channels",
              "--channel",
              "conda-forge",
              requirement,
            ])
          ).stdout,
        ) as Record<string, unknown>;
        return Object.values(found).some(
          (value) => Array.isArray(value) && value.length > 0,
        );
      } catch (error) {
        if (
          error instanceof ProcessExecutionError &&
          /PackagesNotFoundError/.test(error.result.stdout)
        )
          return false;
        throw error;
      }
    },
    async (requirements) =>
      (await vscode.window.showWarningMessage(
        `These requirements need PyPI inside the Conda environment: ${requirements.join(", ")}. Use pip for these packages?`,
        { modal: true },
        "Use PyPI packages",
      )) === "Use PyPI packages",
  );
  // Conda is the owner of the interpreter and native packages. Files-only
  // creates Python+pip only and retains the full desired environment spec.
  const prefix = `${projectPath(target)}/.conda`;
  const exists = await uriExists(
    vscode.Uri.joinPath(root, ".conda", "conda-meta", "history"),
  );
  if (options.actions.installPackages) {
    await writeText(uri, planned);
    await run([
      "env",
      exists ? "update" : "create",
      ...(exists ? [] : ["--yes"]),
      "--prefix",
      prefix,
      "--file",
      "environment.yml",
    ]);
    await run([
      "env",
      "config",
      "vars",
      "set",
      "--prefix",
      prefix,
      "PYTHONNOUSERSITE=1",
    ]);
    await run([
      "run",
      "--no-capture-output",
      "--prefix",
      prefix,
      "python",
      "-m",
      "pip",
      "install",
      "--no-deps",
      "--editable",
      ".",
    ]);
  } else {
    if (!exists)
      await run([
        "create",
        "--yes",
        "--override-channels",
        "--channel",
        "conda-forge",
        "--prefix",
        prefix,
        `python=${runtime.resolvedVersion}`,
        "pip",
      ]);
    await writeText(uri, planned);
    output.appendLine(
      "Conda created Python only. Run conda env update --prefix .conda --file environment.yml to install the declared packages. The current lock snapshot covers installed packages, not the uninstalled specification.",
    );
  }
  if (!options.actions.installPackages)
    await run([
      "env",
      "config",
      "vars",
      "set",
      "--prefix",
      prefix,
      "PYTHONNOUSERSITE=1",
    ]);
  const snapshot = await run(["list", "--prefix", prefix, "--explicit"]);
  const pipSnapshot = await run([
    "run",
    "--no-capture-output",
    "--prefix",
    prefix,
    "python",
    "-m",
    "pip",
    "freeze",
    "--all",
  ]);
  const envDirectory = vscode.Uri.joinPath(root, "environment");
  await vscode.workspace.fs.createDirectory(envDirectory);
  await writeText(
    vscode.Uri.joinPath(envDirectory, "conda-explicit.txt"),
    snapshot.stdout,
  );
  await writeText(
    vscode.Uri.joinPath(envDirectory, "pip-snapshot.txt"),
    pipSnapshot.stdout,
  );
}
