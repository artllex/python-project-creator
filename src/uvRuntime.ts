import {
  recoverDownload,
  uvDownloadEnvironment,
  uvDownloadShellDefaults,
} from "./downloadRecovery";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import * as vscode from "vscode";

import { ProcessExecutionError, runProcess } from "./processRunner";
import { lastNonEmptyLine, markerPayload } from "./processOutput";
import { ProjectTarget, PythonRuntime } from "./models";
import { runWslScript } from "./wslRunner";
import {
  pythonInstallArguments,
  pythonRequestKind,
  pythonResolutionMessage,
  versionMatchesRequest,
} from "./pythonRequest";

const PYTHON_INFO_MARKER = "__PPC_PYTHON__";
const UV_PATH_MARKER = "__PPC_UV__";

interface PythonInfo {
  executable: string;
  version: string;
}

export async function preparePythonRuntime(
  requestedVersion: string,
  target: ProjectTarget,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<PythonRuntime> {
  const uvExecutable = await ensureUvAvailable(target, output, token);
  const python =
    target.kind === "windows"
      ? await installWindowsPython(
          uvExecutable,
          requestedVersion,
          output,
          token,
        )
      : await installWslPython(
          target,
          uvExecutable,
          requestedVersion,
          output,
          token,
        );

  if (!versionMatchesRequest(python.version, requestedVersion)) {
    throw new Error(
      `uv resolved Python ${python.version}, but ${requestedVersion} was requested.`,
    );
  }

  output.appendLine(`Resolved Python ${python.version}: ${python.executable}`);

  return {
    manager: "uv",
    requestedVersion,
    resolvedVersion: python.version,
    executable: python.executable,
  };
}

export async function ensureUvAvailable(
  target: ProjectTarget,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<string> {
  const key =
    target.kind === "windows" ? "windows.uv" : `wsl.${target.distroName}.uv`;
  const configured = vscode.workspace
    .getConfiguration?.("pythonProjectCreator")
    .get<Record<string, string>>("toolPaths", {})[key];
  if (configured) {
    if (target.kind === "windows")
      await runProcess(configured, ["--version"], { output, token });
    else
      await runWslScript(
        target,
        'set -euo pipefail\nexec "$1" --version\n',
        [configured],
        output,
        token,
      );
    return configured;
  }
  const existing =
    target.kind === "windows"
      ? await findWindowsUv(output, token)
      : await findWslUv(target, output, token);

  if (existing) {
    return existing;
  }

  const location =
    target.kind === "windows"
      ? "Windows"
      : `WSL distribution ${target.distroName}`;
  const selection = await vscode.window.showWarningMessage(
    `uv is required to install and select Python versions in ${location}. ` +
      "Install uv now from astral.sh?",
    { modal: true },
    "Install uv",
  );

  if (selection !== "Install uv") {
    throw new Error(
      `uv is required in ${location}. Installation was not approved.`,
    );
  }

  if (target.kind === "windows") {
    await installUvOnWindows(output, token);
    const installed = await findWindowsUv(output, token);
    if (!installed) {
      throw new Error(
        "uv installation completed, but uv.exe could not be located on Windows.",
      );
    }
    return installed;
  }

  await installUvInWsl(target, output, token);
  const installed = await findWslUv(target, output, token);
  if (!installed) {
    throw new Error(
      `uv installation completed, but uv could not be located in ${target.distroName}.`,
    );
  }
  return installed;
}

async function findWindowsUv(
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<string | undefined> {
  const candidates = ["uv", join(homedir(), ".local", "bin", "uv.exe")];

  for (const candidate of candidates) {
    if (candidate !== "uv" && !existsSync(candidate)) {
      continue;
    }

    try {
      await runProcess(candidate, ["--version"], { output, token });
      return candidate;
    } catch (error: unknown) {
      if (error instanceof ProcessExecutionError) {
        continue;
      }
      throw error;
    }
  }

  return undefined;
}

async function findWslUv(
  target: Extract<ProjectTarget, { kind: "wsl" }>,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<string | undefined> {
  const script = String.raw`set -euo pipefail
export PATH="$HOME/.local/bin:$PATH"
uv_path="$(command -v uv)"
"$uv_path" --version >&2
printf '${UV_PATH_MARKER}%s\n' "$uv_path"
`;

  try {
    const result = await runWslScript(target, script, [], output, token);
    return markerPayload(result.stdout, UV_PATH_MARKER);
  } catch (error: unknown) {
    if (error instanceof ProcessExecutionError) {
      return undefined;
    }
    throw error;
  }
}

async function installUvOnWindows(
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  await runProcess(
    "powershell.exe",
    [
      "-NoProfile",
      "-ExecutionPolicy",
      "ByPass",
      "-Command",
      "irm https://astral.sh/uv/install.ps1 | iex",
    ],
    { output, token },
  );
}

async function installUvInWsl(
  target: Extract<ProjectTarget, { kind: "wsl" }>,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<void> {
  const script = String.raw`set -euo pipefail
command -v curl >/dev/null 2>&1 || {
  echo "curl is required to install uv in WSL." >&2
  exit 1
}
curl -LsSf https://astral.sh/uv/install.sh | sh
`;

  await runWslScript(target, script, [], output, token);
}

async function installWindowsPython(
  uvExecutable: string,
  requestedVersion: string,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<PythonInfo> {
  const installArguments = pythonInstallArguments(requestedVersion);
  output.appendLine(pythonResolutionMessage(requestedVersion));

  await recoverDownload(
    () =>
      runProcess(uvExecutable, installArguments, {
        output,
        token,
        env: uvDownloadEnvironment(process.env),
      }),
    output,
    token,
    async () =>
      (await vscode.window.showWarningMessage(
        "Python download is unavailable. Retry without restarting project setup?",
        "Retry download",
        "Stop",
      )) === "Retry download",
  );

  const findResult = await runProcess(
    uvExecutable,
    ["python", "find", "--managed-python", "--no-config", requestedVersion],
    { output, token },
  );
  const executable = lastNonEmptyLine(findResult.stdout);

  return inspectWindowsPython(executable, output, token);
}

async function inspectWindowsPython(
  executable: string,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<PythonInfo> {
  const pythonCode = [
    "import json, sys",
    "version = '.'.join(map(str, sys.version_info[:3]))",
    "print(json.dumps({'executable': sys.executable, 'version': version}))",
  ].join("; ");
  const result = await runProcess(executable, ["-c", pythonCode], {
    output,
    token,
  });

  return parsePythonInfo(lastNonEmptyLine(result.stdout));
}

async function installWslPython(
  target: Extract<ProjectTarget, { kind: "wsl" }>,
  uvExecutable: string,
  requestedVersion: string,
  output: vscode.OutputChannel,
  token: vscode.CancellationToken,
): Promise<PythonInfo> {
  const script = String.raw`set -euo pipefail
uv_path="$1"
requested_version="$2"
request_kind="$3"

if [ "$request_kind" = "minor" ]; then
  echo "Minor version requested; upgrading to the latest available $requested_version.x patch." >&2
  "$uv_path" python install --upgrade "$requested_version"
else
  echo "Exact Python version requested: $requested_version." >&2
  "$uv_path" python install "$requested_version"
fi

interpreter="$(
  "$uv_path" python find \
    --managed-python \
    --no-config \
    "$requested_version"
)"

"$interpreter" -c '
import json
import sys
version = ".".join(map(str, sys.version_info[:3]))
print("${PYTHON_INFO_MARKER}" + json.dumps({
    "executable": sys.executable,
    "version": version,
}))
'
`;

  const result = await recoverDownload(
    () =>
      runWslScript(
        target,
        uvDownloadShellDefaults + script,
        [uvExecutable, requestedVersion, pythonRequestKind(requestedVersion)],
        output,
        token,
      ),
    output,
    token,
    async () =>
      (await vscode.window.showWarningMessage(
        "Python download is unavailable. Retry without restarting project setup?",
        "Retry download",
        "Stop",
      )) === "Retry download",
  );
  const payload = markerPayload(result.stdout, PYTHON_INFO_MARKER);
  return parsePythonInfo(payload);
}

function parsePythonInfo(value: string): PythonInfo {
  const parsed = JSON.parse(value) as Partial<PythonInfo>;
  if (
    typeof parsed.executable !== "string" ||
    typeof parsed.version !== "string"
  ) {
    throw new Error("Python returned invalid interpreter information.");
  }

  return {
    executable: parsed.executable,
    version: parsed.version,
  };
}
