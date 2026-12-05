"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runWslScript = runWslScript;
exports.runWslScriptAsRoot = runWslScriptAsRoot;
const node_crypto_1 = require("node:crypto");
const processRunner_1 = require("./processRunner");
async function runWslScript(target, script, scriptArgs, output, token, timeoutMs) {
    return runWslScriptAsUser(target, undefined, script, scriptArgs, output, token, timeoutMs);
}
async function runWslScriptAsRoot(target, script, scriptArgs, output, token, timeoutMs) {
    return runWslScriptAsUser(target, "root", script, scriptArgs, output, token, timeoutMs);
}
async function runWslScriptAsUser(target, user, script, scriptArgs, output, token, timeoutMs) {
    const userArgs = user ? ["-u", user] : [];
    const groupFile = `/tmp/ppc-process-${(0, node_crypto_1.randomUUID)()}.pid`;
    const delimiter = `PPC_${(0, node_crypto_1.randomUUID)().replaceAll("-", "")}`;
    const wrapped = `set -euo pipefail
# setsid isolates exactly this command and its descendants.
command -v setsid >/dev/null
trap 'rm -f -- "${groupFile}"' EXIT
setsid --wait bash -c 'printf "%s" "$$" > "$1"; shift; exec bash -s -- "$@"' -- '${groupFile}' "$@" <<'${delimiter}' &
${script}
${delimiter}
wait "$!"
`;
    return (0, processRunner_1.runProcess)("wsl.exe", [
        "-d",
        target.distroName,
        ...userArgs,
        "--",
        "bash",
        "-s",
        "--",
        ...scriptArgs,
    ], {
        stdin: wrapped,
        terminate: async () => {
            await (0, processRunner_1.runProcess)("wsl.exe", [
                "-d",
                target.distroName,
                ...userArgs,
                "--",
                "bash",
                "-s",
                "--",
                groupFile,
            ], {
                output,
                timeoutMs: 4000,
                stdin: 'for attempt in $(seq 1 40); do if [ -s "$1" ]; then group=$(cat "$1"); kill -KILL -- "-$group" 2>/dev/null || true; exit 0; fi; sleep 0.05; done',
            });
        },
        output,
        token,
        timeoutMs,
    });
}
//# sourceMappingURL=wslRunner.js.map