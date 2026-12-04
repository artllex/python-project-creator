import * as vscode from "vscode";
import { ProjectOptions, ProjectTarget, PythonRuntime } from "./models";
import { createPoetryEnvironment } from "./poetryEnvironment";
import { createUvProjectEnvironment } from "./uvProjectEnvironment";
import { runTarget, projectPath, environmentPython } from "./tooling";
import { uriExists } from "./workspaceFs";
import { inspectInterpreter } from "./pythonProviders";
import { createCondaEnvironment } from "./condaEnvironment";

export async function createProjectEnvironment(
  options: ProjectOptions,
  target: ProjectTarget,
  runtime: PythonRuntime,
  executable: string,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  const manager = options.projectManager ?? "poetry";
  const python = environmentPython(target, manager);
  const exists = await uriExists(
    vscode.Uri.joinPath(
      target.projectUri,
      manager === "conda" ? ".conda" : ".venv",
    ),
  );
  if (exists)
    await inspectInterpreter(
      python,
      runtime.resolvedVersion,
      target,
      output,
      token,
    );
  if (manager === "poetry") {
    await createPoetryEnvironment(
      options,
      target,
      runtime,
      executable,
      output,
      token,
    );
  } else if (manager === "uv") {
    await createUvProjectEnvironment(
      options,
      target,
      { ...runtime, uvExecutable: executable },
      output,
      token,
    );
  } else if (manager === "conda") {
    await createCondaEnvironment(
      options,
      target,
      runtime,
      executable,
      output,
      token,
    );
  } else {
    const env: Record<string, string> =
      manager === "pdm"
        ? {
            PDM_IGNORE_ACTIVE_VENV: "1",
            PDM_CHECK_UPDATE: "false",
            PDM_NON_INTERACTIVE: "1",
          }
        : { HATCH_PYTHON: runtime.executable, HATCH_INTERACTIVE: "false" };
    const run = (args: string[]) =>
      runTarget(
        target,
        executable,
        args,
        output,
        token,
        projectPath(target),
        env,
      );
    if (manager === "pdm") {
      await run(["config", "--local", "venv.in_project", "true"]);
      await run(["config", "--local", "python.use_venv", "true"]);
      if (!exists)
        await run(["venv", "create", "--with", "venv", runtime.executable]);
      await run(["use", "--first", "--no-version-file", python]);
      await run(["lock", "-G", ":all"]);
      if (options.actions.installPackages) await run(["sync", "-G", ":all"]);
    } else {
      // Creating only the empty environment avoids installing packages when
      // the user selected files only. Hatch owns subsequent synchronization.
      if (!exists)
        await runTarget(
          target,
          runtime.executable,
          ["-m", "venv", `${projectPath(target)}/.venv`],
          output,
          token,
        );
      if (options.actions.installPackages) {
        await run(["env", "lock", "default"]);
        await run(["dep", "sync"]);
        // Hatch skips project installation when the files-only environment already exists.
        await run([
          "run",
          "python",
          "-m",
          "pip",
          "install",
          "--no-deps",
          "--editable",
          ".",
        ]);
        await run(["run", "python", "-c", "import sys; print(sys.executable)"]);
      } else
        output.appendLine(
          "Hatch files-only: empty .venv and configuration created. Locking is deferred because hatch env lock also synchronizes dependencies. Run hatch env lock default when ready to install.",
        );
    }
  }
  await inspectInterpreter(
    python,
    runtime.resolvedVersion,
    target,
    output,
    token,
  );
}
