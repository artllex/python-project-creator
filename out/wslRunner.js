"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runWslScript = runWslScript;
exports.runWslScriptAsRoot = runWslScriptAsRoot;
const processRunner_1 = require("./processRunner");
async function runWslScript(target, script, scriptArgs, output, token) {
    return runWslScriptAsUser(target, undefined, script, scriptArgs, output, token);
}
async function runWslScriptAsRoot(target, script, scriptArgs, output, token) {
    return runWslScriptAsUser(target, "root", script, scriptArgs, output, token);
}
async function runWslScriptAsUser(target, user, script, scriptArgs, output, token) {
    const userArgs = user ? ["-u", user] : [];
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
        stdin: script,
        output,
        token,
    });
}
//# sourceMappingURL=wslRunner.js.map