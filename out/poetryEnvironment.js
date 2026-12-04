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
exports.ensurePoetryAvailable = ensurePoetryAvailable;
exports.createPoetryEnvironment = createPoetryEnvironment;
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const vscode = __importStar(require("vscode"));
const processRunner_1 = require("./processRunner");
const processOutput_1 = require("./processOutput");
const wslRunner_1 = require("./wslRunner");
const POETRY_VERIFY_MARKER = "__PPC_POETRY_PYTHON__";
const POETRY_PATH_MARKER = "__PPC_POETRY_PATH__";
async function ensurePoetryAvailable(target, runtime, output, token) {
    const existing = target.kind === "windows"
        ? await findWindowsPoetry(runtime.uvExecutable, output, token)
        : await findWslPoetry(target, runtime.uvExecutable, output, token);
    if (existing) {
        return existing;
    }
    const location = target.kind === "windows"
        ? "Windows"
        : `WSL distribution ${target.distroName}`;
    const selection = await vscode.window.showWarningMessage(`Poetry is required to create and manage the project environment in ${location}. ` +
        "Install Poetry now with uv?", { modal: true }, "Install Poetry");
    if (selection !== "Install Poetry") {
        throw new Error(`Poetry is required in ${location}. Installation was not approved.`);
    }
    if (target.kind === "windows") {
        await (0, processRunner_1.runProcess)(runtime.uvExecutable, ["tool", "install", "poetry"], {
            output,
            token,
        });
        await tryUpdateUvShellWindows(runtime.uvExecutable, output, token);
        const installed = await findWindowsPoetry(runtime.uvExecutable, output, token);
        if (!installed) {
            throw new Error("Poetry installation completed, but the Poetry executable could not be located on Windows.");
        }
        return installed;
    }
    const script = String.raw `set -euo pipefail
uv_path="$1"
"$uv_path" tool install poetry
"$uv_path" tool update-shell || true
`;
    await (0, wslRunner_1.runWslScript)(target, script, [runtime.uvExecutable], output, token);
    const installed = await findWslPoetry(target, runtime.uvExecutable, output, token);
    if (!installed) {
        throw new Error(`Poetry installation completed, but Poetry could not be located in ${target.distroName}.`);
    }
    return installed;
}
async function createPoetryEnvironment(options, target, runtime, poetryExecutable, output, token) {
    if (target.kind === "windows") {
        await (0, processRunner_1.runProcess)(poetryExecutable, ["config", "virtualenvs.in-project", "true", "--local"], {
            cwd: target.projectPath,
            output,
            token,
        });
        await (0, processRunner_1.runProcess)(poetryExecutable, ["env", "use", runtime.executable], {
            cwd: target.projectPath,
            output,
            token,
        });
        await (0, processRunner_1.runProcess)(poetryExecutable, ["lock"], {
            cwd: target.projectPath, output, token,
        });
        if (options.actions.installPackages) {
            await (0, processRunner_1.runProcess)(poetryExecutable, ["install"], {
                cwd: target.projectPath,
                output,
                token,
            });
        }
        await verifyWindowsEnvironment(target, runtime, poetryExecutable, output, token);
        return;
    }
    const script = String.raw `set -euo pipefail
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
    const result = await (0, wslRunner_1.runWslScript)(target, script, [
        poetryExecutable,
        target.linuxPath,
        runtime.executable,
        options.actions.installPackages ? "yes" : "no",
    ], output, token);
    const actual = parseVerifiedVersion(result.stdout);
    assertExactVersion(actual, runtime.resolvedVersion);
}
async function findWindowsPoetry(uvExecutable, output, token) {
    try {
        await (0, processRunner_1.runProcess)("poetry", ["--version"], { output, token });
        return "poetry";
    }
    catch (error) {
        if (!(error instanceof processRunner_1.ProcessExecutionError)) {
            throw error;
        }
    }
    try {
        const result = await (0, processRunner_1.runProcess)(uvExecutable, ["tool", "dir", "--bin"], { output, token });
        const binDir = (0, processOutput_1.lastNonEmptyLine)(result.stdout);
        const candidates = [
            (0, node_path_1.join)(binDir, "poetry.exe"),
            (0, node_path_1.join)(binDir, "poetry.cmd"),
            (0, node_path_1.join)(binDir, "poetry"),
        ];
        for (const candidate of candidates) {
            if (!(0, node_fs_1.existsSync)(candidate)) {
                continue;
            }
            try {
                await (0, processRunner_1.runProcess)(candidate, ["--version"], { output, token });
                return candidate;
            }
            catch (error) {
                if (!(error instanceof processRunner_1.ProcessExecutionError)) {
                    throw error;
                }
            }
        }
    }
    catch (error) {
        if (!(error instanceof processRunner_1.ProcessExecutionError)) {
            throw error;
        }
    }
    return undefined;
}
async function findWslPoetry(target, uvExecutable, output, token) {
    const script = String.raw `set -euo pipefail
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
        const result = await (0, wslRunner_1.runWslScript)(target, script, [uvExecutable], output, token);
        return (0, processOutput_1.markerPayload)(result.stdout, POETRY_PATH_MARKER);
    }
    catch (error) {
        if (error instanceof processRunner_1.ProcessExecutionError) {
            return undefined;
        }
        throw error;
    }
}
async function tryUpdateUvShellWindows(uvExecutable, output, token) {
    try {
        await (0, processRunner_1.runProcess)(uvExecutable, ["tool", "update-shell"], {
            output,
            token,
        });
    }
    catch (error) {
        if (!(error instanceof processRunner_1.ProcessExecutionError)) {
            throw error;
        }
        output.appendLine("uv could not update the shell PATH automatically; the extension will use Poetry by its full path.");
    }
}
async function verifyWindowsEnvironment(target, runtime, poetryExecutable, output, token) {
    const code = [
        "import json, sys",
        "version = '.'.join(map(str, sys.version_info[:3]))",
        `print('${POETRY_VERIFY_MARKER}' + json.dumps({'version': version, 'executable': sys.executable}))`,
    ].join("; ");
    const result = await (0, processRunner_1.runProcess)(poetryExecutable, ["run", "python", "-c", code], {
        cwd: target.projectPath,
        output,
        token,
    });
    const actual = parseVerifiedVersion(result.stdout);
    assertExactVersion(actual, runtime.resolvedVersion);
}
function parseVerifiedVersion(stdout) {
    const line = (0, processOutput_1.markerLine)(stdout, POETRY_VERIFY_MARKER);
    const parsed = JSON.parse(line.slice(POETRY_VERIFY_MARKER.length));
    if (typeof parsed.version !== "string") {
        throw new Error("Poetry environment verification returned invalid data.");
    }
    return parsed.version;
}
function assertExactVersion(actual, expected) {
    if (actual !== expected) {
        throw new Error(`Poetry created Python ${actual}, but Python ${expected} was resolved by uv.`);
    }
}
//# sourceMappingURL=poetryEnvironment.js.map