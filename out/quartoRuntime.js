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
exports.ensureQuartoAvailable = ensureQuartoAvailable;
exports.verifyQuartoIntegration = verifyQuartoIntegration;
exports.quartoBinDirectory = quartoBinDirectory;
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const vscode = __importStar(require("vscode"));
const collections_1 = require("./collections");
const processRunner_1 = require("./processRunner");
const processOutput_1 = require("./processOutput");
const wslRunner_1 = require("./wslRunner");
const QUARTO_PATH_MARKER = "__PPC_QUARTO_PATH__";
const QUARTO_INSTALL_MARKER = "__PPC_QUARTO_INSTALL__";
async function ensureQuartoAvailable(target, runtime, output, token) {
    const existing = target.kind === "windows"
        ? await findWindowsQuarto(output, token)
        : await findWslQuarto(target, output, token);
    if (existing) {
        return existing;
    }
    const location = target.kind === "windows"
        ? "Windows"
        : `WSL distribution ${target.distroName}`;
    const selection = await vscode.window.showWarningMessage(`Quarto reporting was selected, but the Quarto CLI is not installed in ${location}.`, { modal: true }, "Install Quarto", "Create files only");
    if (selection === "Create files only") {
        output.appendLine("Quarto files will be generated without installing the Quarto CLI.");
        return undefined;
    }
    if (selection !== "Install Quarto") {
        throw new Error("Quarto setup was cancelled.");
    }
    const installed = await installQuarto(target, runtime, output, token);
    output.appendLine(`Installed Quarto ${installed.version}: ${installed.executable}`);
    return installed;
}
const tooling_1 = require("./tooling");
async function verifyQuartoIntegration(target, quarto, output, token, manager = "poetry") {
    if (target.kind === "windows") {
        const pythonPath = (0, tooling_1.environmentPython)(target, manager);
        await runWindowsQuarto(quarto.executable, ["check", "jupyter"], target.projectPath, { ...process.env, QUARTO_PYTHON: pythonPath }, output, token);
        return;
    }
    const script = String.raw `set -euo pipefail
quarto_path="$1"
project_dir="$2"
export QUARTO_PYTHON="$3"
cd "$project_dir"
"$quarto_path" check jupyter
`;
    await (0, wslRunner_1.runWslScript)(target, script, [quarto.executable, target.linuxPath, (0, tooling_1.environmentPython)(target, manager)], output, token);
}
async function findWindowsQuarto(output, token) {
    const candidates = [];
    try {
        const result = await (0, processRunner_1.runProcess)("powershell.exe", [
            "-NoProfile",
            "-ExecutionPolicy",
            "ByPass",
            "-Command",
            "$command = Get-Command quarto -ErrorAction SilentlyContinue; if ($command) { $command.Source }",
        ], { output, token });
        const discovered = (0, processOutput_1.lastNonEmptyLineOrUndefined)(result.stdout);
        if (discovered) {
            candidates.push(discovered);
        }
    }
    catch (error) {
        if (!(error instanceof processRunner_1.ProcessExecutionError)) {
            throw error;
        }
    }
    const localAppData = process.env.LOCALAPPDATA;
    if (localAppData) {
        candidates.push((0, node_path_1.join)(localAppData, "Programs", "Quarto", "bin", "quarto.exe"), (0, node_path_1.join)(localAppData, "Programs", "Quarto", "bin", "quarto.cmd"));
    }
    candidates.push("C:\\Program Files\\Quarto\\bin\\quarto.exe", "C:\\Program Files\\Quarto\\bin\\quarto.cmd");
    for (const candidate of (0, collections_1.unique)(candidates)) {
        if (isExplicitPath(candidate) && !(0, node_fs_1.existsSync)(candidate)) {
            continue;
        }
        try {
            const version = await getWindowsQuartoVersion(candidate, output, token);
            return {
                executable: candidate,
                version,
                installedByCreator: false,
            };
        }
        catch (error) {
            if (!(error instanceof processRunner_1.ProcessExecutionError)) {
                throw error;
            }
        }
    }
    return undefined;
}
async function findWslQuarto(target, output, token) {
    const script = String.raw `set -euo pipefail
export PATH="$HOME/.local/bin:$PATH"
quarto_path="$(command -v quarto)"
version="$("$quarto_path" --version | tail -n 1 | tr -d '\r')"
printf '${QUARTO_PATH_MARKER}%s|%s\n' "$quarto_path" "$version"
`;
    try {
        const result = await (0, wslRunner_1.runWslScript)(target, script, [], output, token);
        const payload = (0, processOutput_1.markerPayload)(result.stdout, QUARTO_PATH_MARKER);
        const separator = payload.lastIndexOf("|");
        if (separator < 1) {
            throw new Error("Quarto returned invalid executable information.");
        }
        return {
            executable: payload.slice(0, separator),
            version: payload.slice(separator + 1),
            installedByCreator: false,
        };
    }
    catch (error) {
        if (error instanceof processRunner_1.ProcessExecutionError) {
            return undefined;
        }
        throw error;
    }
}
async function installQuarto(target, runtime, output, token) {
    const installer = quartoInstallerPython();
    let stdout;
    if (target.kind === "windows") {
        const result = await (0, processRunner_1.runProcess)(runtime.executable, ["-"], {
            stdin: installer,
            output,
            token,
        });
        stdout = result.stdout;
    }
    else {
        const encoded = Buffer.from(installer, "utf8").toString("base64");
        const script = String.raw `set -euo pipefail
interpreter="$1"
encoded="$2"
"$interpreter" -c 'import base64, sys; exec(compile(base64.b64decode(sys.argv[1]), "<quarto-installer>", "exec"))' "$encoded"
`;
        const result = await (0, wslRunner_1.runWslScript)(target, script, [runtime.executable, encoded], output, token);
        stdout = result.stdout;
    }
    const payload = (0, processOutput_1.markerPayload)(stdout, QUARTO_INSTALL_MARKER);
    const parsed = JSON.parse(payload);
    if (typeof parsed.executable !== "string" ||
        typeof parsed.version !== "string") {
        throw new Error("The Quarto installer returned invalid data.");
    }
    const installed = {
        executable: parsed.executable,
        version: parsed.version,
        installedByCreator: true,
    };
    if (target.kind === "windows") {
        await getWindowsQuartoVersion(installed.executable, output, token);
    }
    else {
        const script = String.raw `set -euo pipefail
"$1" --version
`;
        await (0, wslRunner_1.runWslScript)(target, script, [installed.executable], output, token);
    }
    return installed;
}
async function getWindowsQuartoVersion(executable, output, token) {
    const result = await runWindowsQuarto(executable, ["--version"], undefined, process.env, output, token);
    const version = (0, processOutput_1.lastNonEmptyLineOrUndefined)(result.stdout);
    if (!version) {
        throw new Error("Quarto did not return a version.");
    }
    return version;
}
async function runWindowsQuarto(executable, args, cwd, env, output, token) {
    const invocation = [executable, ...args]
        .map(quotePowerShellLiteral)
        .join(" ");
    return (0, processRunner_1.runProcess)("powershell.exe", [
        "-NoProfile",
        "-ExecutionPolicy",
        "ByPass",
        "-Command",
        `& ${invocation}`,
    ], { cwd, env, output, token });
}
function quartoInstallerPython() {
    return String.raw `import ctypes
import json
import os
import platform
from pathlib import Path
import re
import shutil
import tarfile
import tempfile
import urllib.request
import zipfile

MARKER = "${QUARTO_INSTALL_MARKER}"
API = "https://api.github.com/repos/quarto-dev/quarto-cli/releases/latest"
request = urllib.request.Request(API, headers={"User-Agent": "python-project-creator"})
with urllib.request.urlopen(request) as response:
    release = json.load(response)

tag = str(release["tag_name"])
version = tag.removeprefix("v")
system = platform.system().lower()
machine = platform.machine().lower()

if system == "windows":
    pattern = re.compile(r"-win\\.zip$")
    install_root = Path(os.environ["LOCALAPPDATA"]) / "Programs" / "Quarto"
elif system == "linux":
    if machine in {"x86_64", "amd64"}:
        pattern = re.compile(r"-linux-(?:amd64|x86_64)\\.tar\\.gz$")
    elif machine in {"aarch64", "arm64"}:
        pattern = re.compile(r"-linux-(?:arm64|aarch64)\\.tar\\.gz$")
    else:
        raise SystemExit(f"Unsupported Linux architecture for Quarto: {machine}")
    install_root = Path.home() / ".local" / "share" / "quarto"
else:
    raise SystemExit(f"Unsupported platform for Quarto installation: {system}")

asset = next(
    (item for item in release.get("assets", []) if pattern.search(str(item.get("name", "")))),
    None,
)
if asset is None:
    raise SystemExit("No compatible Quarto release asset was found.")

install_root.mkdir(parents=True, exist_ok=True)
version_dir = install_root / tag
if version_dir.exists():
    shutil.rmtree(version_dir)
version_dir.mkdir(parents=True)

with tempfile.TemporaryDirectory(prefix="python-project-creator-quarto-") as temp_dir:
    archive = Path(temp_dir) / str(asset["name"])
    download = urllib.request.Request(
        str(asset["browser_download_url"]),
        headers={"User-Agent": "python-project-creator"},
    )
    with urllib.request.urlopen(download) as response, archive.open("wb") as target:
        shutil.copyfileobj(response, target)

    if archive.name.endswith(".zip"):
        with zipfile.ZipFile(archive) as bundle:
            bundle.extractall(version_dir)
    else:
        with tarfile.open(archive, "r:gz") as bundle:
            bundle.extractall(version_dir)

names = ["quarto.exe", "quarto.cmd"] if system == "windows" else ["quarto"]
quarto_source = None
for name in names:
    for candidate in version_dir.rglob(name):
        if candidate.parent.name == "bin":
            quarto_source = candidate
            break
    if quarto_source is not None:
        break
if quarto_source is None:
    raise SystemExit("The downloaded Quarto archive did not contain a CLI executable.")

if system == "windows":
    stable_bin = install_root / "bin"
    stable_bin.mkdir(parents=True, exist_ok=True)
    wrapper = stable_bin / "quarto.cmd"
    wrapper.write_text(
        '@echo off\r\n"' + str(quarto_source) + '" %*\r\n',
        encoding="utf-8",
    )
    executable = wrapper

    try:
        import winreg
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, "Environment") as key:
            try:
                user_path, value_type = winreg.QueryValueEx(key, "Path")
            except FileNotFoundError:
                user_path, value_type = "", winreg.REG_EXPAND_SZ
            parts = [part for part in user_path.split(";") if part]
            if str(stable_bin).lower() not in {part.lower() for part in parts}:
                parts.append(str(stable_bin))
                winreg.SetValueEx(key, "Path", 0, value_type, ";".join(parts))
        HWND_BROADCAST = 0xFFFF
        WM_SETTINGCHANGE = 0x001A
        ctypes.windll.user32.SendMessageTimeoutW(
            HWND_BROADCAST,
            WM_SETTINGCHANGE,
            0,
            "Environment",
            0x0002,
            5000,
            None,
        )
    except Exception:
        pass
else:
    stable_bin = Path.home() / ".local" / "bin"
    stable_bin.mkdir(parents=True, exist_ok=True)
    executable = stable_bin / "quarto"
    if executable.exists() or executable.is_symlink():
        executable.unlink()
    executable.symlink_to(quarto_source)
    quarto_source.chmod(quarto_source.stat().st_mode | 0o111)

    profile = Path.home() / ".profile"
    path_line = 'export PATH="$HOME/.local/bin:$PATH"'
    current = profile.read_text(encoding="utf-8") if profile.exists() else ""
    if path_line not in current:
        with profile.open("a", encoding="utf-8") as handle:
            if current and not current.endswith("\n"):
                handle.write("\n")
            handle.write("\n# Added by Python Project Creator\n" + path_line + "\n")

print(MARKER + json.dumps({"executable": str(executable), "version": version}))
`;
}
function quotePowerShellLiteral(value) {
    return `'${value.replaceAll("'", "''")}'`;
}
function isExplicitPath(value) {
    return value.includes("\\") || value.includes("/");
}
function quartoBinDirectory(quarto) {
    return quarto ? (0, node_path_1.dirname)(quarto.executable) : undefined;
}
//# sourceMappingURL=quartoRuntime.js.map