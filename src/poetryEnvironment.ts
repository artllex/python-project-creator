import * as vscode from "vscode";

import { ProjectOptions, ProjectTarget, PythonRuntime } from "./models";
import { runProcess } from "./processRunner";
import { markerLine } from "./processOutput";
import { runWslScript } from "./wslRunner";

const POETRY_VERIFY_MARKER = "__PPC_POETRY_PYTHON__";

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
      cwd: target.projectPath,
      output,
      token,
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
  const parsed = JSON.parse(line.slice(POETRY_VERIFY_MARKER.length)) as {
    version?: unknown;
  };
  if (typeof parsed.version !== "string") {
    throw new Error("Poetry environment verification returned invalid data.");
  }
  return parsed.version;
}

function assertExactVersion(actual: string, expected: string): void {
  if (actual !== expected) {
    throw new Error(
      `Poetry created Python ${actual}, but Python ${expected} was resolved by the Python provider.`,
    );
  }
}
