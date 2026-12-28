"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.preparePythonRuntime = preparePythonRuntime;
exports.ensureUvAvailable = ensureUvAvailable;
const downloadRecovery_1 = require("./downloadRecovery");
const node_fs_1 = require("node:fs");
const node_os_1 = require("node:os");
const node_path_1 = require("node:path");
const vscode = __importStar(require("vscode"));
const processRunner_1 = require("./processRunner");
const processOutput_1 = require("./processOutput");
const wslRunner_1 = require("./wslRunner");
const pythonRequest_1 = require("./pythonRequest");
const PYTHON_INFO_MARKER = "__PPC_PYTHON__";
const UV_PATH_MARKER = "__PPC_UV__";
async function preparePythonRuntime(requestedVersion, target, output, token) {
    const uvExecutable = await ensureUvAvailable(target, output, token);
    const python = target.kind === "windows"
        ? await installWindowsPython(uvExecutable, requestedVersion, output, token)
        : await installWslPython(target, uvExecutable, requestedVersion, output, token);
    if (!(0, pythonRequest_1.versionMatchesRequest)(python.version, requestedVersion)) {
        throw new Error(`uv resolved Python ${python.version}, but ${requestedVersion} was requested.`);
    }
    output.appendLine(`Resolved Python ${python.version}: ${python.executable}`);
    return {
        manager: "uv",
        requestedVersion,
        resolvedVersion: python.version,
        executable: python.executable,
    };
}
async function ensureUvAvailable(target, output, token) {
    const key = target.kind === "windows" ? "windows.uv" : `wsl.${target.distroName}.uv`;
    const configured = vscode.workspace
        .getConfiguration?.("pythonProjectCreator")
        .get("toolPaths", {})[key];
    if (configured) {
        if (target.kind === "windows")
            await (0, processRunner_1.runProcess)(configured, ["--version"], { output, token });
        else
            await (0, wslRunner_1.runWslScript)(target, 'set -euo pipefail\nexec "$1" --version\n', [configured], output, token);
        return configured;
    }
    const existing = target.kind === "windows"
        ? await findWindowsUv(output, token)
        : await findWslUv(target, output, token);
    if (existing) {
        return existing;
    }
    const location = target.kind === "windows"
        ? "Windows"
        : `WSL distribution ${target.distroName}`;
    const selection = await vscode.window.showWarningMessage(`uv is required to install and select Python versions in ${location}. ` +
        "Install uv now from astral.sh?", { modal: true }, "Install uv");
    if (selection !== "Install uv") {
        throw new Error(`uv is required in ${location}. Installation was not approved.`);
    }
    if (target.kind === "windows") {
        await installUvOnWindows(output, token);
        const installed = await findWindowsUv(output, token);
        if (!installed) {
            throw new Error("uv installation completed, but uv.exe could not be located on Windows.");
        }
        return installed;
    }
    await installUvInWsl(target, output, token);
    const installed = await findWslUv(target, output, token);
    if (!installed) {
        throw new Error(`uv installation completed, but uv could not be located in ${target.distroName}.`);
    }
    return installed;
}
async function findWindowsUv(output, token) {
    const candidates = ["uv", (0, node_path_1.join)((0, node_os_1.homedir)(), ".local", "bin", "uv.exe")];
    for (const candidate of candidates) {
        if (candidate !== "uv" && !(0, node_fs_1.existsSync)(candidate)) {
            continue;
        }
        try {
            await (0, processRunner_1.runProcess)(candidate, ["--version"], { output, token });
            return candidate;
        }
        catch (error) {
            if (error instanceof processRunner_1.ProcessExecutionError) {
                continue;
            }
            throw error;
        }
    }
    return undefined;
}
async function findWslUv(target, output, token) {
    const script = String.raw `set -euo pipefail
export PATH="$HOME/.local/bin:$PATH"
uv_path="$(command -v uv)"
"$uv_path" --version >&2
printf '${UV_PATH_MARKER}%s\n' "$uv_path"
`;
    try {
        const result = await (0, wslRunner_1.runWslScript)(target, script, [], output, token);
        return (0, processOutput_1.markerPayload)(result.stdout, UV_PATH_MARKER);
    }
    catch (error) {
        if (error instanceof processRunner_1.ProcessExecutionError) {
            return undefined;
        }
        throw error;
    }
}
async function installUvOnWindows(output, token) {
    await (0, processRunner_1.runProcess)("powershell.exe", [
        "-NoProfile",
        "-ExecutionPolicy",
        "ByPass",
        "-Command",
        "irm https://astral.sh/uv/install.ps1 | iex",
    ], { output, token });
}
async function installUvInWsl(target, output, token) {
    const script = String.raw `set -euo pipefail
command -v curl >/dev/null 2>&1 || {
  echo "curl is required to install uv in WSL." >&2
  exit 1
}
curl -LsSf https://astral.sh/uv/install.sh | sh
`;
    await (0, wslRunner_1.runWslScript)(target, script, [], output, token);
}
async function installWindowsPython(uvExecutable, requestedVersion, output, token) {
    const installArguments = (0, pythonRequest_1.pythonInstallArguments)(requestedVersion);
    output.appendLine((0, pythonRequest_1.pythonResolutionMessage)(requestedVersion));
    await (0, downloadRecovery_1.recoverDownload)(() => (0, processRunner_1.runProcess)(uvExecutable, installArguments, {
        output,
        token,
        env: (0, downloadRecovery_1.uvDownloadEnvironment)(process.env),
    }), output, token, async () => (await vscode.window.showWarningMessage("Python download is unavailable. Retry without restarting project setup?", "Retry download", "Stop")) === "Retry download");
    const findResult = await (0, processRunner_1.runProcess)(uvExecutable, ["python", "find", "--managed-python", "--no-config", requestedVersion], { output, token });
    const executable = (0, processOutput_1.lastNonEmptyLine)(findResult.stdout);
    return inspectWindowsPython(executable, output, token);
}
async function inspectWindowsPython(executable, output, token) {
    const pythonCode = [
        "import json, sys",
        "version = '.'.join(map(str, sys.version_info[:3]))",
        "print(json.dumps({'executable': sys.executable, 'version': version}))",
    ].join("; ");
    const result = await (0, processRunner_1.runProcess)(executable, ["-c", pythonCode], {
        output,
        token,
    });
    return parsePythonInfo((0, processOutput_1.lastNonEmptyLine)(result.stdout));
}
async function installWslPython(target, uvExecutable, requestedVersion, output, token) {
    const script = String.raw `set -euo pipefail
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
    const result = await (0, downloadRecovery_1.recoverDownload)(() => (0, wslRunner_1.runWslScript)(target, downloadRecovery_1.uvDownloadShellDefaults + script, [uvExecutable, requestedVersion, (0, pythonRequest_1.pythonRequestKind)(requestedVersion)], output, token), output, token, async () => (await vscode.window.showWarningMessage("Python download is unavailable. Retry without restarting project setup?", "Retry download", "Stop")) === "Retry download");
    const payload = (0, processOutput_1.markerPayload)(result.stdout, PYTHON_INFO_MARKER);
    return parsePythonInfo(payload);
}
function parsePythonInfo(value) {
    const parsed = JSON.parse(value);
    if (typeof parsed.executable !== "string" ||
        typeof parsed.version !== "string") {
        throw new Error("Python returned invalid interpreter information.");
    }
    return {
        executable: parsed.executable,
        version: parsed.version,
    };
}
//# sourceMappingURL=uvRuntime.js.map