import { chooseExecutable, condaCandidates } from "./executablePicker";
import * as vscode from "vscode";
import { homedir } from "node:os";
import { join } from "node:path";
import { ProcessResult, ProjectManager, ProjectTarget } from "./models";
import { runProcess, ProcessExecutionError } from "./processRunner";
import { runWslScript } from "./wslRunner";
import {
  installDirectTool,
  windowsDirectToolPath,
} from "./directToolInstaller";
import { toolInstallationMode } from "./toolInstallation";
import { ensureUvAvailable } from "./uvRuntime";

import { assertToolVersion, managerLabel } from "./managerPolicy";
export { managers, managerLabel, runPrefix } from "./managerPolicy";
export const projectPath = (target: ProjectTarget): string =>
  target.kind === "windows" ? target.projectPath : target.linuxPath;
export const environmentFolder = (manager: ProjectManager): string =>
  manager === "conda" ? ".conda" : ".venv";
export function environmentPython(
  target: ProjectTarget,
  manager: ProjectManager,
): string {
  return target.kind === "windows"
    ? join(
        target.projectPath,
        environmentFolder(manager),
        ...(manager === "conda" ? [] : ["Scripts"]),
        "python.exe",
      )
    : `${target.linuxPath}/${environmentFolder(manager)}/bin/python`;
}

export async function runTarget(
  target: ProjectTarget,
  command: string,
  args: string[],
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
  cwd?: string,
  env: Record<string, string> = {},
): Promise<ProcessResult> {
  if (target.kind === "windows")
    return runProcess(command, args, {
      cwd,
      output,
      token,
      env: { ...process.env, ...env },
    });
  return runWslScript(
    target,
    'set -euo pipefail\nexport PATH="$HOME/.local/bin:$PATH"\ncwd="$1"; shift\nif [ -n "$cwd" ]; then cd "$cwd"; fi\nexec env "$@"\n',
    [
      cwd ?? "",
      ...Object.entries(env).map(([key, value]) => `${key}=${value}`),
      command,
      ...args,
    ],
    output,
    token,
  );
}

const selectedToolPaths = new Map<string, string>();

export async function ensureTool(
  id: ProjectManager,
  target: ProjectTarget,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<string> {
  if (id === "uv") return ensureUvAvailable(target, output, token);
  const verify = async (executable: string) => {
    const version = await runTarget(
      target,
      executable,
      ["--version"],
      output,
      token,
    );
    assertToolVersion(id, version.stdout + version.stderr);
  };
  const key =
    target.kind === "windows"
      ? `windows.${id}`
      : `wsl.${target.distroName}.${id}`;
  const configured = vscode.workspace
    .getConfiguration?.("pythonProjectCreator")
    .get<Record<string, string>>("toolPaths", {})[key];
  if (configured) {
    await verify(configured);
    return configured;
  }
  const remembered = selectedToolPaths.get(key);
  if (remembered) {
    try {
      await verify(remembered);
      return remembered;
    } catch (error) {
      if (!(error instanceof ProcessExecutionError)) throw error;
      selectedToolPaths.delete(key);
    }
  }
  if (target.kind === "wsl" && id !== "conda") {
    try {
      const found = await runWslScript(
        target,
        'set -euo pipefail\ncase "$1" in hatch) printf "%s/.local/bin/hatch" "$HOME";; *) printf "%s/.local/share/python-project-creator/tools/%s/bin/%s" "$HOME" "$1" "$1";; esac\n',
        [id],
        output,
        token,
      );
      const executable = found.stdout.trim();
      await verify(executable);
      return executable;
    } catch (error) {
      if (!(error instanceof ProcessExecutionError)) throw error;
    }
  }
  const candidates = [
    id,
    ...(target.kind === "windows" ? [windowsDirectToolPath(id)] : []),
    ...(target.kind === "windows"
      ? [join(homedir(), ".local", "bin", `${id}.exe`)]
      : []),
  ].filter((value): value is string => Boolean(value));
  for (const candidate of candidates) {
    try {
      await verify(candidate);
      return candidate;
    } catch (error) {
      if (!(error instanceof ProcessExecutionError)) throw error;
    }
  }
  const mode = toolInstallationMode();
  const directLabel = `Install ${managerLabel(id)} directly`;
  const choice = await vscode.window.showWarningMessage(
    `${managerLabel(id)} is required in ${target.kind === "windows" ? "Windows" : target.distroName}.`,
    { modal: true },
    ...(id === "conda"
      ? ["Select executable"]
      : mode === "direct"
        ? [directLabel, "Select executable"]
        : ["Install with uv", "Select executable"]),
  );
  if (choice === directLabel && id !== "conda") {
    const installed = await installDirectTool(id, target, output, token);
    await verify(installed);
    selectedToolPaths.set(key, installed);
    return installed;
  }
  if (choice === "Select executable") {
    const executable =
      id === "conda"
        ? await chooseExecutable(
            target,
            "Conda executable",
            target.kind === "windows" ? condaCandidates() : [],
          )
        : await vscode.window.showInputBox({
            title: `${managerLabel(id)} executable`,
            prompt: "Full path in the target environment",
            ignoreFocusOut: true,
          });
    if (!executable?.trim()) throw new Error("Tool selection cancelled.");
    await verify(executable.trim());
    selectedToolPaths.set(key, executable.trim());
    return executable.trim();
  }
  if (choice !== "Install with uv" || id === "conda")
    throw new Error(
      `${managerLabel(id)} is unavailable. Install it or configure pythonProjectCreator.toolPaths, then retry. No project environment was replaced.`,
    );
  const uv = await ensureUvAvailable(target, output, token);
  await runTarget(target, uv, ["tool", "install", id], output, token);
  const result = await runTarget(
    target,
    uv,
    ["tool", "dir", "--bin"],
    output,
    token,
  );
  const bin = result.stdout.trim().split(/\r?\n/).at(-1)!;
  const installed =
    target.kind === "windows" ? join(bin, `${id}.exe`) : `${bin}/${id}`;
  await verify(installed);
  selectedToolPaths.set(key, installed);
  return installed;
}

export async function runProjectTool(
  manager: ProjectManager,
  executable: string,
  target: ProjectTarget,
  args: string[],
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<ProcessResult> {
  return runTarget(
    target,
    executable,
    manager === "conda"
      ? [
          "run",
          "--no-capture-output",
          "--prefix",
          `${projectPath(target)}/.conda`,
          ...args,
        ]
      : ["run", ...args],
    output,
    token,
    projectPath(target),
  );
}
