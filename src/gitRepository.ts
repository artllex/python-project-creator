import { existsSync } from "node:fs";
import { join } from "node:path";

import * as vscode from "vscode";

import { unique } from "./collections";
import { GitRuntime, ProjectTarget } from "./models";
import { ProcessExecutionError, runProcess } from "./processRunner";
import { markerPayload } from "./processOutput";
import { runWslScript, runWslScriptAsRoot } from "./wslRunner";

const GIT_PATH_MARKER = "__PPC_GIT_PATH__";

export async function ensureGitAvailable(
  target: ProjectTarget,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<GitRuntime | undefined> {
  const existing =
    target.kind === "windows"
      ? await findWindowsGit(output, token)
      : await findWslGit(target, output, token);

  if (existing) {
    return existing;
  }

  const location =
    target.kind === "windows"
      ? "Windows"
      : `WSL distribution ${target.distroName}`;
  const selection = await vscode.window.showWarningMessage(
    `Git repository creation was selected, but Git is not installed in ${location}.`,
    { modal: true },
    "Install Git",
    "Continue without Git",
  );

  if (selection === "Continue without Git") {
    output.appendLine("Git repository initialization was skipped.");
    return undefined;
  }
  if (selection !== "Install Git") {
    throw new Error("Git setup was cancelled.");
  }

  if (target.kind === "windows") {
    await installGitOnWindows(output, token);
    const installed = await findWindowsGit(output, token);
    if (!installed) {
      throw new Error(
        "Git installation completed, but git.exe could not be located. " +
          "Restart VS Code and try again.",
      );
    }
    return { ...installed, installedByCreator: true };
  }

  await installGitInWsl(target, output, token);
  const installed = await findWslGit(target, output, token);
  if (!installed) {
    throw new Error(
      `Git installation completed, but Git could not be located in ${target.distroName}.`,
    );
  }
  return { ...installed, installedByCreator: true };
}

export async function initializeGit(
  target: ProjectTarget,
  git: GitRuntime,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  if (target.kind === "windows") {
    await runProcess(git.executable, ["init"], {
      cwd: target.projectPath,
      output,
      token,
    });
    return;
  }

  await runWslScript(
    target,
    'set -euo pipefail\ngit_path="$1"\nproject_dir="$2"\ncd "$project_dir"\n"$git_path" init\n',
    [git.executable, target.linuxPath],
    output,
    token,
  );
}

async function findWindowsGit(
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<GitRuntime | undefined> {
  const candidates = ["git"];
  const programFiles = process.env.ProgramFiles;
  const programFilesX86 = process.env["ProgramFiles(x86)"];
  const localAppData = process.env.LOCALAPPDATA;

  if (programFiles) {
    candidates.push(join(programFiles, "Git", "cmd", "git.exe"));
  }
  if (programFilesX86) {
    candidates.push(join(programFilesX86, "Git", "cmd", "git.exe"));
  }
  if (localAppData) {
    candidates.push(join(localAppData, "Programs", "Git", "cmd", "git.exe"));
  }

  for (const candidate of unique(candidates)) {
    if (candidate !== "git" && !existsSync(candidate)) {
      continue;
    }
    try {
      await runProcess(candidate, ["--version"], { output, token });
      return { executable: candidate, installedByCreator: false };
    } catch (error: unknown) {
      if (error instanceof ProcessExecutionError) {
        continue;
      }
      throw error;
    }
  }

  return undefined;
}

async function findWslGit(
  target: Extract<ProjectTarget, { kind: "wsl" }>,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<GitRuntime | undefined> {
  const script = String.raw`set -euo pipefail
git_path="$(command -v git)"
"$git_path" --version >&2
printf '${GIT_PATH_MARKER}%s\n' "$git_path"
`;

  try {
    const result = await runWslScript(target, script, [], output, token);
    return {
      executable: markerPayload(result.stdout, GIT_PATH_MARKER),
      installedByCreator: false,
    };
  } catch (error: unknown) {
    if (error instanceof ProcessExecutionError) {
      return undefined;
    }
    throw error;
  }
}

async function installGitOnWindows(
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  try {
    await runProcess("winget", ["--version"], { output, token });
  } catch (error: unknown) {
    if (error instanceof ProcessExecutionError) {
      throw new Error(
        "Automatic Git installation on Windows requires winget. " +
          "Install Git manually or make winget available, then run the creator again.",
      );
    }
    throw error;
  }

  await runProcess(
    "winget",
    [
      "install",
      "--id",
      "Git.Git",
      "--exact",
      "--source",
      "winget",
      "--accept-package-agreements",
      "--accept-source-agreements",
      "--silent",
    ],
    { output, token },
  );
}

async function installGitInWsl(
  target: Extract<ProjectTarget, { kind: "wsl" }>,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  const script = String.raw`set -euo pipefail
if command -v apt-get >/dev/null 2>&1; then
  apt-get update
  DEBIAN_FRONTEND=noninteractive apt-get install -y git
elif command -v dnf >/dev/null 2>&1; then
  dnf install -y git
elif command -v yum >/dev/null 2>&1; then
  yum install -y git
elif command -v zypper >/dev/null 2>&1; then
  zypper --non-interactive install git
elif command -v pacman >/dev/null 2>&1; then
  pacman -Sy --noconfirm git
elif command -v apk >/dev/null 2>&1; then
  apk add --no-cache git
else
  echo "No supported package manager was found in this WSL distribution." >&2
  exit 1
fi
`;

  await runWslScriptAsRoot(target, script, [], output, token);
}

