import { existsSync } from "node:fs";
import { join } from "node:path";

import * as vscode from "vscode";

import {
  ProjectOptions,
  ProjectTarget,
  PythonRuntime,
} from "./models";
import { ProcessExecutionError, runProcess } from "./processRunner";
import { lastNonEmptyLine, markerLine, markerPayload } from "./processOutput";
import { runWslScript } from "./wslRunner";

const POETRY_VERIFY_MARKER = "__PPC_POETRY_PYTHON__";
const POETRY_PATH_MARKER = "__PPC_POETRY_PATH__";

export async function ensurePoetryAvailable(
  target: ProjectTarget,
  runtime: PythonRuntime,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<string> {
  const existing =
    target.kind === "windows"
      ? await findWindowsPoetry(runtime.uvExecutable, output, token)
      : await findWslPoetry(target, runtime.uvExecutable, output, token);

  if (existing) {
    return existing;
  }

  const location =
    target.kind === "windows"
      ? "Windows"
      : `WSL distribution ${target.distroName}`;
  const selection = await vscode.window.showWarningMessage(
    `Poetry is required to create and manage the project environment in ${location}. ` +
      "Install Poetry now with uv?",
    { modal: true },
    "Install Poetry",
  );

  if (selection !== "Install Poetry") {
    throw new Error(
      `Poetry is required in ${location}. Installation was not approved.`,
    );
  }

  if (target.kind === "windows") {
    await runProcess(runtime.uvExecutable, ["tool", "install", "poetry"], {
      output,
      token,
    });
    await tryUpdateUvShellWindows(runtime.uvExecutable, output, token);
    const installed = await findWindowsPoetry(
      runtime.uvExecutable,
      output,
      token,
    );
    if (!installed) {
      throw new Error(
        "Poetry installation completed, but the Poetry executable could not be located on Windows.",
      );
    }
    return installed;
  }

  const script = String.raw`set -euo pipefail
uv_path="$1"
"$uv_path" tool install poetry
"$uv_path" tool update-shell || true
`;
  await runWslScript(
    target,
    script,
    [runtime.uvExecutable],
    output,
    token,
  );
  const installed = await findWslPoetry(
    target,
    runtime.uvExecutable,
    output,
    token,
  );
  if (!installed) {
    throw new Error(
      `Poetry installation completed, but Poetry could not be located in ${target.distroName}.`,
    );
  }
  return installed;
}

export async function createPoetryEnvironment(
  options: ProjectOptions,
  target: ProjectTarget,
  runtime: PythonRuntime,
  poetryExecutable: string,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  if (target.kind === "windows") {
    await runProcess(
      poetryExecutable,
      ["config", "virtualenvs.in-project", "true", "--local"],
      {
        cwd: target.projectPath,
        output,
        token,
      },
    );
    await runProcess(poetryExecutable, ["env", "use", runtime.executable], {
      cwd: target.projectPath,
      output,
      token,
    });

    await runProcess(poetryExecutable, ["lock"], {
      cwd: target.projectPath, output, token,
    });

    if (options.actions.installPackages) {
      await runProcess(poetryExecutable, ["install"], {
        cwd: target.projectPath,
        output,
        token,
      });
    }

    await verifyWindowsEnvironment(
      target,
      runtime,
      poetryExecutable,
      output,
      token,
    );
    return;
  }

  const script = String.raw`set -euo pipefail
export PATH="$HOME/.local/bin:$PATH"
poetry_path="$1"
project_dir="$2"
interpreter="$3"
install_packages="$4"

cd "$project_dir"
"$poetry_path" config virtualenvs.in-project true --local
"$poetry_path" env use "$interpreter"
"$poetry_path" lock

if [ "$install_packages" = "yes" ]; then
  "$poetry_path" install
fi

"$poetry_path" env info --path
"$poetry_path" run python -c '
import json
import sys
version = ".".join(map(str, sys.version_info[:3]))
print("${POETRY_VERIFY_MARKER}" + json.dumps({
    "executable": sys.executable,
    "version": version,
}))
'
`;

  const result = await runWslScript(
    target,
    script,
    [
      poetryExecutable,
      target.linuxPath,
      runtime.executable,
      options.actions.installPackages ? "yes" : "no",
    ],
    output,
    token,
  );
  const actual = parseVerifiedVersion(result.stdout);
  assertExactVersion(actual, runtime.resolvedVersion);
}

async function findWindowsPoetry(
  uvExecutable: string,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<string | undefined> {
  try {
    await runProcess("poetry", ["--version"], { output, token });
    return "poetry";
  } catch (error: unknown) {
    if (!(error instanceof ProcessExecutionError)) {
      throw error;
    }
  }

  try {
    const result = await runProcess(
      uvExecutable,
      ["tool", "dir", "--bin"],
      { output, token },
    );
    const binDir = lastNonEmptyLine(result.stdout);
    const candidates = [
      join(binDir, "poetry.exe"),
      join(binDir, "poetry.cmd"),
      join(binDir, "poetry"),
    ];
    for (const candidate of candidates) {
      if (!existsSync(candidate)) {
        continue;
      }
      try {
        await runProcess(candidate, ["--version"], { output, token });
        return candidate;
      } catch (error: unknown) {
        if (!(error instanceof ProcessExecutionError)) {
          throw error;
        }
      }
    }
  } catch (error: unknown) {
    if (!(error instanceof ProcessExecutionError)) {
      throw error;
    }
  }

  return undefined;
}

async function findWslPoetry(
  target: Extract<ProjectTarget, { kind: "wsl" }>,
  uvExecutable: string,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<string | undefined> {
  const script = String.raw`set -euo pipefail
uv_path="$1"
export PATH="$HOME/.local/bin:$PATH"

if command -v poetry >/dev/null 2>&1; then
  poetry_path="$(command -v poetry)"
else
  bin_dir="$("$uv_path" tool dir --bin 2>/dev/null || true)"
  poetry_path="$bin_dir/poetry"
  [ -x "$poetry_path" ] || exit 1
fi

"$poetry_path" --version >&2
printf '${POETRY_PATH_MARKER}%s\n' "$poetry_path"
`;

  try {
    const result = await runWslScript(
      target,
      script,
      [uvExecutable],
      output,
      token,
    );
    return markerPayload(result.stdout, POETRY_PATH_MARKER);
  } catch (error: unknown) {
    if (error instanceof ProcessExecutionError) {
      return undefined;
    }
    throw error;
  }
}

async function tryUpdateUvShellWindows(
  uvExecutable: string,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  try {
    await runProcess(uvExecutable, ["tool", "update-shell"], {
      output,
      token,
    });
  } catch (error: unknown) {
    if (!(error instanceof ProcessExecutionError)) {
      throw error;
    }
    output.appendLine(
      "uv could not update the shell PATH automatically; the extension will use Poetry by its full path.",
    );
  }
}

async function verifyWindowsEnvironment(
  target: Extract<ProjectTarget, { kind: "windows" }>,
  runtime: PythonRuntime,
  poetryExecutable: string,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  const code = [
    "import json, sys",
    "version = '.'.join(map(str, sys.version_info[:3]))",
    `print('${POETRY_VERIFY_MARKER}' + json.dumps({'version': version, 'executable': sys.executable}))`,
  ].join("; ");
  const result = await runProcess(
    poetryExecutable,
    ["run", "python", "-c", code],
    {
      cwd: target.projectPath,
      output,
      token,
    },
  );
  const actual = parseVerifiedVersion(result.stdout);
  assertExactVersion(actual, runtime.resolvedVersion);
}

function parseVerifiedVersion(stdout: string): string {
  const line = markerLine(stdout, POETRY_VERIFY_MARKER);
  const parsed = JSON.parse(
    line.slice(POETRY_VERIFY_MARKER.length),
  ) as { version?: unknown };
  if (typeof parsed.version !== "string") {
    throw new Error("Poetry environment verification returned invalid data.");
  }
  return parsed.version;
}


function assertExactVersion(actual: string, expected: string): void {
  if (actual !== expected) {
    throw new Error(
      `Poetry created Python ${actual}, but Python ${expected} was resolved by uv.`,
    );
  }
}
