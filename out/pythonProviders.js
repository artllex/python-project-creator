"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.compatibleManagers = void 0;
exports.isInterpreterPath = isInterpreterPath;
exports.highestVersion = highestVersion;
exports.inspectInterpreter = inspectInterpreter;
exports.resolvePython = resolvePython;
const managerPolicy_1 = require("./managerPolicy");
var managerPolicy_2 = require("./managerPolicy");
Object.defineProperty(exports, "compatibleManagers", { enumerable: true, get: function () { return managerPolicy_2.compatibleManagers; } });
const node_path_1 = require("node:path");
const uvRuntime_1 = require("./uvRuntime");
const tooling_1 = require("./tooling");
const pythonRequest_1 = require("./pythonRequest");
function isInterpreterPath(path, target) {
    return target.kind === "windows"
        ? node_path_1.win32.isAbsolute(path)
        : (0, node_path_1.isAbsolute)(path) && path.startsWith("/");
}
function highestVersion(versions, request) {
    const matches = versions.filter((version) => /^3\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(version) &&
        (0, pythonRequest_1.versionMatchesRequest)(version, request));
    matches.sort((a, b) => {
        const left = a.split(".").map(Number), right = b.split(".").map(Number);
        return right[1] - left[1] || right[2] - left[2];
    });
    if (!matches[0])
        throw new Error(`No supported CPython version matches ${request}. Choose another Python provider or version.`);
    return matches[0];
}
async function inspectInterpreter(path, request, target, output, token) {
    if (!isInterpreterPath(path, target))
        throw new Error("Python must be selected by its full path in the target environment.");
    const result = await (0, tooling_1.runTarget)(target, path, [
        "-c",
        "import sys,json; print(json.dumps({'executable':sys.executable,'version':'.'.join(map(str,sys.version_info[:3]))}))",
    ], output, token);
    const value = JSON.parse(result.stdout.trim().split(/\r?\n/).at(-1));
    if (typeof value.executable !== "string" ||
        typeof value.version !== "string" ||
        !isInterpreterPath(value.executable, target) ||
        !/^3\.\d+\.\d+$/.test(value.version) ||
        (request !== undefined && !(0, pythonRequest_1.versionMatchesRequest)(value.version, request)))
        throw new Error(`Selected Python does not match ${request}.`);
    return { executable: value.executable, version: value.version };
}
async function resolvePython(options, request, target, output, token) {
    const provider = options.pythonProvider ?? "uv";
    if (!(0, managerPolicy_1.compatibleManagers)(provider, options.projectManager ?? "poetry"))
        throw new Error("Conda must own both Python and its project environment.");
    if (options.pythonExecutable) {
        const info = await inspectInterpreter(options.pythonExecutable, request, target, output, token);
        return {
            manager: provider,
            requestedVersion: request,
            resolvedVersion: info.version,
            executable: info.executable,
        };
    }
    if (provider === "uv")
        return (0, uvRuntime_1.preparePythonRuntime)(request, target, output, token);
    if (provider === "existing")
        throw new Error("An existing Python interpreter must be selected by its full path.");
    const tool = await (0, tooling_1.ensureTool)(provider, target, output, token);
    const run = (args) => (0, tooling_1.runTarget)(target, tool, args, output, token);
    let executable;
    if (provider === "conda") {
        const result = await run([
            "search",
            "--json",
            "--override-channels",
            "--channel",
            "conda-forge",
            `python=${request}`,
        ]);
        const found = JSON.parse(result.stdout);
        const version = highestVersion((found.python ?? []).map((item) => item.version), request);
        return {
            manager: provider,
            requestedVersion: request,
            resolvedVersion: version,
            executable: (0, tooling_1.environmentPython)(target, "conda"),
        };
    }
    if (provider === "pdm") {
        const result = await run(["python", "install", "--list"]);
        const available = [
            ...result.stdout.matchAll(/^cpython@(3\.\d+\.\d+)\s*$/gm),
        ].map((match) => match[1]);
        const version = highestVersion(available, request);
        await run(["python", "install", version]);
        executable = (await run(["python", "find", "--managed", version])).stdout
            .trim()
            .split(/\r?\n/)
            .at(-1);
    }
    else if (provider === "poetry") {
        const list = (await run(["--no-ansi", "python", "list", "--all", request]))
            .stdout;
        const version = highestVersion([...list.matchAll(/^\s*(3\.\d+\.\d+)\s+CPython\s+Poetry\s+/gm)].map((match) => match[1]), request);
        const pathFromList = (text) => {
            const rows = [
                ...text.matchAll(/^\s*(3\.\d+\.\d+)\s+CPython\s+Poetry\s+(.+?)\s*$/gm),
            ];
            return rows.find((row) => row[1] === version && isInterpreterPath(row[2], target))?.[2];
        };
        let installed = pathFromList(list);
        if (!installed) {
            await run(["--no-interaction", "python", "install", version]);
            installed = pathFromList((await run(["--no-ansi", "python", "list", "--managed", version]))
                .stdout);
        }
        if (!installed)
            throw new Error("Poetry did not report the installed interpreter path.");
        executable = installed;
        // Some releases list an installation directory rather than the binary.
        if (!/python(?:\d+(?:\.\d+)*)?(?:\.exe)?$/i.test(executable))
            executable += target.kind === "windows" ? "\\python.exe" : "/bin/python3";
    }
    else {
        const minor = request.split(".").slice(0, 2).join(".");
        if ((0, pythonRequest_1.pythonRequestKind)(request) === "minor")
            await run(["python", "install", "--private", "--update", minor]);
        else {
            try {
                const found = (await run(["python", "find", minor])).stdout.trim();
                const info = await inspectInterpreter(found, request, target, output, token);
                return {
                    manager: provider,
                    requestedVersion: request,
                    resolvedVersion: info.version,
                    executable: info.executable,
                };
            }
            catch (error) {
                if (token.isCancellationRequested)
                    throw error;
            }
            await run(["python", "install", "--private", request]);
        }
        executable = (await run(["python", "find", minor])).stdout
            .trim()
            .split(/\r?\n/)
            .at(-1);
    }
    const info = await inspectInterpreter(executable, request, target, output, token);
    return {
        manager: provider,
        requestedVersion: request,
        resolvedVersion: info.version,
        executable: info.executable,
    };
}
//# sourceMappingURL=pythonProviders.js.map