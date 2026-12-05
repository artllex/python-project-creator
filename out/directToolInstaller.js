"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.windowsDirectToolPath = void 0;
exports.installDirectTool = installDirectTool;
const node_os_1 = require("node:os");
const node_path_1 = require("node:path");
const node_fs_1 = require("node:fs");
const processRunner_1 = require("./processRunner");
const wslRunner_1 = require("./wslRunner");
const processOutput_1 = require("./processOutput");
const hatchStandalone_1 = require("./hatchStandalone");
const windowsDirectToolPath = (id) => id === "hatch"
    ? (0, hatchStandalone_1.windowsHatchPath)()
    : (0, node_path_1.join)(process.env.LOCALAPPDATA ?? (0, node_path_1.join)((0, node_os_1.homedir)(), "AppData", "Local"), "PythonProjectCreator", "tools", id, "Scripts", id + ".exe");
exports.windowsDirectToolPath = windowsDirectToolPath;
async function installDirectTool(id, target, output, token, destination) {
    if (id === "hatch")
        return (0, hatchStandalone_1.installHatchStandalone)(target, output, token, destination);
    if (target.kind === "windows") {
        const root = destination ??
            (0, node_path_1.join)(process.env.LOCALAPPDATA ?? (0, node_path_1.join)((0, node_os_1.homedir)(), "AppData", "Local"), "PythonProjectCreator", "tools", id);
        if ((0, node_fs_1.existsSync)(root))
            throw new Error("Direct tool destination exists. Select its executable or use another destination; no files were replaced.");
        let python;
        for (const [command, args] of [
            ["py", ["-3"]],
            ["python", []],
            ["python3", []],
        ]) {
            try {
                python = (await (0, processRunner_1.runProcess)(command, [
                    ...args,
                    "-c",
                    "import sys; assert sys.version_info >= (3,10); print(sys.executable)",
                ], { output, token })).stdout.trim();
                break;
            }
            catch (error) {
                if (!(error instanceof processRunner_1.ProcessExecutionError))
                    throw error;
            }
        }
        if (!python)
            throw new Error("Direct installation of Poetry/PDM requires an installed Python 3.10+. Install Python first or choose With uv.");
        await (0, processRunner_1.runProcess)(python, ["-m", "venv", root], { output, token });
        await (0, processRunner_1.runProcess)((0, node_path_1.join)(root, "Scripts", "python.exe"), ["-m", "pip", "install", id], { output, token });
        return (0, node_path_1.join)(root, "Scripts", id + ".exe");
    }
    const script = String.raw `set -euo pipefail
id="$1"
root="$2"
if [ -z "$root" ]; then root="$HOME/.local/share/python-project-creator/tools/$id"; fi
if [ -e "$root" ]; then echo 'Direct tool destination exists; no files replaced.' >&2; exit 1; fi
command -v python3 >/dev/null || { echo 'Direct installation requires Python 3.10+ and venv support.' >&2; exit 1; }
python3 -c 'import sys; assert sys.version_info >= (3,10)'
python3 -m venv "$root"
"$root/bin/python" -m pip install "$id"
printf '__PPC_DIRECT__%s\n' "$root/bin/$id"
`;
    return (0, processOutput_1.markerPayload)((await (0, wslRunner_1.runWslScript)(target, script, [id, destination ?? ""], output, token))
        .stdout, "__PPC_DIRECT__");
}
//# sourceMappingURL=directToolInstaller.js.map