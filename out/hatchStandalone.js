"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.windowsHatchPath = void 0;
exports.installHatchStandalone = installHatchStandalone;
const node_os_1 = require("node:os");
const node_path_1 = require("node:path");
const promises_1 = require("node:fs/promises");
const processRunner_1 = require("./processRunner");
const wslRunner_1 = require("./wslRunner");
const processOutput_1 = require("./processOutput");
const windowsHatchPath = () => (0, node_path_1.join)(process.env.LOCALAPPDATA ?? (0, node_path_1.join)((0, node_os_1.homedir)(), "AppData", "Local"), "PythonProjectCreator", "tools", "hatch", "hatch.exe");
exports.windowsHatchPath = windowsHatchPath;
async function installHatchStandalone(target, output, token, destination) {
    if (target.kind === "windows") {
        if (process.arch !== "x64" && process.arch !== "ia32")
            throw new Error("Direct Hatch installation currently supports Windows x64/x86. Select an installed executable for this architecture.");
        const temporary = await (0, promises_1.mkdtemp)((0, node_path_1.join)((0, node_os_1.tmpdir)(), "ppc-hatch-"));
        const executable = destination ?? (0, exports.windowsHatchPath)();
        const asset = process.arch === "x64"
            ? "hatch-x86_64-pc-windows-msvc.zip"
            : "hatch-i686-pc-windows-msvc.zip";
        try {
            const script = String.raw `$ErrorActionPreference='Stop'
$archive=Join-Path $args[0] 'hatch.zip'
Invoke-WebRequest -UseBasicParsing -Uri ('https://github.com/pypa/hatch/releases/latest/download/'+$args[2]) -OutFile $archive
$expanded=Join-Path $args[0] 'expanded'
Expand-Archive -LiteralPath $archive -DestinationPath $expanded
$binary=@(Get-ChildItem -LiteralPath $expanded -Recurse -File -Filter 'hatch.exe')
if($binary.Count -ne 1){throw 'Hatch archive does not contain exactly one executable.'}
if(Test-Path -LiteralPath $args[1]){throw 'Hatch destination already exists; no files were replaced.'}
New-Item -ItemType Directory -Path (Split-Path -Parent $args[1]) -Force | Out-Null
Copy-Item -LiteralPath $binary[0].FullName -Destination $args[1]
`;
            // Arguments go through a script file, never interpolation into shell code.
            const { writeFile } = await import("node:fs/promises");
            const file = (0, node_path_1.join)(temporary, "install.ps1");
            await writeFile(file, script);
            await (0, processRunner_1.runProcess)("powershell.exe", [
                "-NoProfile",
                "-ExecutionPolicy",
                "Bypass",
                "-File",
                file,
                temporary,
                executable,
                asset,
            ], { output, token });
            return executable;
        }
        finally {
            await (0, promises_1.rm)(temporary, { recursive: true, force: true });
        }
    }
    const script = String.raw `set -euo pipefail
case "$(uname -m)" in
  x86_64) arch=x86_64;;
  aarch64|arm64) arch=aarch64;;
  *) echo 'Unsupported architecture for direct Hatch installation.' >&2; exit 1;;
esac
destination="$1"
if [ -z "$destination" ]; then destination="$HOME/.local/bin/hatch"; fi
if [ -e "$destination" ]; then echo 'Hatch destination already exists; no files were replaced.' >&2; exit 1; fi
temporary="$(mktemp -d)"
trap 'rm -rf -- "$temporary"' EXIT
curl --fail --location --silent --show-error "https://github.com/pypa/hatch/releases/latest/download/hatch-$arch-unknown-linux-gnu.tar.gz" -o "$temporary/hatch.tar.gz"
mkdir "$temporary/expanded"
tar -xzf "$temporary/hatch.tar.gz" -C "$temporary/expanded"
binary="$(find "$temporary/expanded" -type f -name hatch)"
if [ "$(find "$temporary/expanded" -type f -name hatch | wc -l)" -ne 1 ]; then echo 'Hatch archive does not contain exactly one executable.' >&2; exit 1; fi
mkdir -p "$(dirname "$destination")"
install -m 755 "$binary" "$destination"
printf '__PPC_HATCH__%s\n' "$destination"
`;
    const result = await (0, wslRunner_1.runWslScript)(target, script, [destination ?? ""], output, token);
    return (0, processOutput_1.markerPayload)(result.stdout, "__PPC_HATCH__");
}
//# sourceMappingURL=hatchStandalone.js.map