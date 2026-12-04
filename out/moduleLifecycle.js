"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.installPreCommitHook = installPreCommitHook;
const processRunner_1 = require("./processRunner");
const wslRunner_1 = require("./wslRunner");
async function installPreCommitHook(target, poetryExecutable, output, token) {
    if (target.kind === "windows") {
        await (0, processRunner_1.runProcess)(poetryExecutable, ["run", "pre-commit", "install"], {
            cwd: target.projectPath,
            output,
            token,
        });
        return;
    }
    const script = String.raw `set -euo pipefail
poetry_path="$1"
project_dir="$2"
cd "$project_dir"
"$poetry_path" run pre-commit install
`;
    await (0, wslRunner_1.runWslScript)(target, script, [poetryExecutable, target.linuxPath], output, token);
}
//# sourceMappingURL=moduleLifecycle.js.map