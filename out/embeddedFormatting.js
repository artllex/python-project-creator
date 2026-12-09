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
exports.embeddedDocumentEdits = embeddedDocumentEdits;
exports.registerEmbeddedFormatting = registerEmbeddedFormatting;
const promises_1 = require("node:fs/promises");
const formatResultCache_1 = require("./formatResultCache");
const vscode = __importStar(require("vscode"));
const node_path_1 = require("node:path");
const prettier = __importStar(require("prettier"));
const embeddedCode_1 = require("./embeddedCode");
const processRunner_1 = require("./processRunner");
const wslRunner_1 = require("./wslRunner");
const platform_1 = require("./platform");
const tooling_1 = require("./tooling");
const projectAdoption_1 = require("./projectAdoption");
const workspaceFs_1 = require("./workspaceFs");
const resultCache = new formatResultCache_1.FormatResultCache();
const parsers = {
    javascript: "babel",
    typescript: "typescript",
    jsx: "babel",
    tsx: "typescript",
    json: "json",
    jsonc: "jsonc",
    yaml: "yaml",
    html: "html",
    css: "css",
    scss: "scss",
};
const extensions = {
    javascript: "js",
    typescript: "ts",
};
// Subprocess stdout contains document text. Never send it to the output channel.
const silent = {
    append() { },
    appendLine() { },
};
async function embeddedDocumentEdits(document, options, token, output) {
    if (!vscode.workspace.isTrusted ||
        !["markdown", "quarto"].includes(document.languageId))
        return [];
    const config = vscode.workspace.getConfiguration("pythonProjectCreator", document.uri);
    if (!config.get("embeddedFormatting.enabled", true))
        return [];
    const folder = vscode.workspace.getWorkspaceFolder(document.uri);
    if (!folder || document.uri.scheme === "untitled")
        return [];
    const manifestUri = vscode.Uri.joinPath(folder.uri, ".python-project-creator.json");
    if (!(await (0, workspaceFs_1.uriExists)(manifestUri)))
        return [];
    let manifest;
    try {
        manifest = (0, projectAdoption_1.parseManifest)(await (0, workspaceFs_1.readText)(manifestUri));
    }
    catch {
        output.appendLine("Embedded formatting skipped: invalid PPC manifest.");
        return [];
    }
    const version = document.version;
    const source = document.getText();
    if (source.length > 200_000) {
        output.appendLine("Embedded formatting skipped: document exceeds 200,000 characters.");
        return [];
    }
    const target = (0, platform_1.createProjectTarget)(folder.uri);
    const path = target.kind === "windows" ? node_path_1.win32 : node_path_1.posix;
    const filename = target.kind === "windows"
        ? document.uri.fsPath
        : target.linuxPath + document.uri.path.slice(folder.uri.path.length);
    const cwd = path.dirname(filename);
    const localFilename = target.kind === "wsl" && process.platform === "win32"
        ? target.uncPath +
            document.uri.path.slice(folder.uri.path.length).replaceAll("/", "\\")
        : document.uri.fsPath;
    const python = (0, tooling_1.environmentPython)(target, manifest.projectManager ?? "uv");
    const cancellation = new vscode.CancellationTokenSource();
    const subscription = token.onCancellationRequested(() => cancellation.cancel());
    const timer = setTimeout(() => cancellation.cancel(), 12_000);
    const cancelled = () => token.isCancellationRequested ||
        cancellation.token.isCancellationRequested ||
        document.version !== version ||
        document.isClosed;
    const report = (message) => output.appendLine(`Embedded formatting: ${message}`);
    const failed = new Set();
    const run = async (command, args, input) => {
        const result = target.kind === "windows" || process.platform !== "win32"
            ? await (0, processRunner_1.runProcess)(command, args, {
                cwd,
                stdin: input,
                output: silent,
                token: cancellation.token,
                timeoutMs: 4000,
                maxOutputBytes: 1_000_000,
            })
            : await (0, wslRunner_1.runWslScript)(target, `set -euo pipefail\ncd -- "$1"; shift\nprintf '%s' '${Buffer.from(input).toString("base64")}' | base64 --decode | "$@"\n`, [cwd, command, ...args], silent, cancellation.token, 4000);
        return result.stdout;
    };
    try {
        // Local config may load project plugins, so this path is trust-gated above.
        // For WSL, read configuration through its UNC path in the Windows UI host.
        const localConfig = await prettier.resolveConfig(localFilename, {
            editorconfig: true,
            useCache: false,
        });
        const preferences = vscode.workspace.getConfiguration("prettier", document.uri);
        const userOptions = {};
        for (const option of (await prettier.getSupportInfo()).options) {
            if (!option.name)
                continue;
            const value = preferences.get(option.name);
            if (value !== undefined)
                userOptions[option.name] = value;
        }
        const prettierOptions = {
            tabWidth: options.tabSize,
            useTabs: !options.insertSpaces,
            ...userOptions,
            ...localConfig,
            endOfLine: source.includes("\r\n") ? "crlf" : "lf",
        };
        // Quarto prose/frontmatter/divs are preserved. Markdown layout is formatted
        // once, with embedded formatting disabled so each code block has one owner.
        let text = source;
        if (document.languageId === "markdown")
            text = await prettier.format(source, {
                ...prettierOptions,
                filepath: localFilename,
                parser: "markdown",
                embeddedLanguageFormatting: "off",
            });
        text = (0, embeddedCode_1.restoreFenceBodies)(source, text);
        const stamps = [];
        const fsPath = process.platform === "win32" ? node_path_1.win32 : node_path_1.posix;
        let directory = fsPath.dirname(localFilename);
        while (true) {
            const current = directory;
            const names = [
                "pyproject.toml",
                "ruff.toml",
                ".ruff.toml",
                ".sqlfluff",
                "setup.cfg",
                "tox.ini",
                ".JuliaFormatter.toml",
                "Project.toml",
                "Manifest.toml",
                ".editorconfig",
                "package.json",
            ];
            stamps.push(...(await Promise.all(names.map(async (name) => {
                const filename = fsPath.join(current, name);
                try {
                    const value = await (0, promises_1.stat)(filename);
                    return `${filename}:${value.mtimeMs}:${value.size}`;
                }
                catch {
                    return filename + ":missing";
                }
            }))));
            const parent = fsPath.dirname(directory);
            if (parent === directory)
                break;
            directory = parent;
        }
        const cacheContext = JSON.stringify([
            localFilename,
            prettierOptions,
            manifest,
            config.get("embeddedFormatting.rExecutable"),
            config.get("embeddedFormatting.juliaExecutable"),
            stamps,
        ]);
        const formatBlock = async (language, code) => {
            if (failed.has(language) || cancelled())
                return undefined;
            try {
                if (parsers[language]) {
                    const blockFilename = localFilename + "." + (extensions[language] ?? language);
                    const blockConfig = await prettier.resolveConfig(blockFilename, {
                        editorconfig: true,
                        useCache: false,
                    });
                    return await prettier.format(code, {
                        ...prettierOptions,
                        ...blockConfig,
                        filepath: blockFilename,
                        parser: parsers[language],
                    });
                }
                if (language === "python") {
                    if (!manifest.modules.includes("ruff")) {
                        failed.add(language);
                        report("Python block preserved: Ruff was not selected for this project.");
                        return undefined;
                    }
                    return await run(python, ["-m", "ruff", "format", "--stdin-filename", filename + ".py", "-"], code);
                }
                if (language === "sql")
                    return await run(python, [
                        "-m",
                        "sqlfluff",
                        "format",
                        "--templater",
                        "raw",
                        "--stdin-filename",
                        filename + ".sql",
                        "-",
                    ], code);
                if (language === "r")
                    return await run(config.get("embeddedFormatting.rExecutable", "Rscript"), [
                        "--vanilla",
                        "-e",
                        'cat(paste(styler::style_text(readLines(file("stdin"), warn=FALSE)), collapse="\\n"), "\\n", sep="")',
                    ], code);
                if (language === "julia")
                    return await run(config.get("embeddedFormatting.juliaExecutable", "julia"), [
                        "--startup-file=no",
                        "--history-file=no",
                        "--project=" + cwd,
                        "-e",
                        `using JuliaFormatter, TOML
let dir = pwd(), cfg = Dict{String,Any}()
while true
    file = joinpath(dir, ".JuliaFormatter.toml")
    if isfile(file); cfg = TOML.parsefile(file); break; end
    parent = dirname(dir); parent == dir && break; dir = parent
end
style = pop!(cfg, "style", "default")
styles = Dict("default"=>:DefaultStyle, "yas"=>:YASStyle, "blue"=>:BlueStyle, "sciml"=>:SciMLStyle, "minimal"=>:MinimalStyle)
haskey(styles, lowercase(style)) || error("Unsupported JuliaFormatter style")
for key in ("ignore", "verbose", "overwrite", "format_markdown"); pop!(cfg, key, nothing); end
opts = Dict(Symbol(k)=>v for (k,v) in cfg)
print(format_text(read(stdin, String); style=getproperty(JuliaFormatter, styles[lowercase(style)])(), opts...))
end`,
                    ], code);
                failed.add(language);
                report(`${language} blocks preserved: no formatter is available for this host.`);
            }
            catch {
                report(`${language} block preserved: formatter missing, syntax rejected or time limit exceeded. Check the project formatter configuration.`);
            }
            return undefined;
        };
        text = await (0, embeddedCode_1.formatCodeFences)(text, async (language, code) => {
            // Resolve overrides before looking in the cache so external config edits
            // take effect immediately, even when the code itself did not change.
            const blockFilename = localFilename + "." + (extensions[language] ?? language);
            const overrides = parsers[language]
                ? await prettier.resolveConfig(blockFilename, {
                    editorconfig: true,
                    useCache: false,
                })
                : null;
            if (!config.get("embeddedFormatting.cache", true))
                return formatBlock(language, code);
            return resultCache.format(cacheContext + JSON.stringify(overrides), language, code, () => formatBlock(language, code));
        }, cancelled, report);
        if (cancelled() || text === source)
            return [];
        return [
            vscode.TextEdit.replace(new vscode.Range(document.positionAt(0), document.positionAt(source.length)), text),
        ];
    }
    catch (error) {
        report(`Document preserved: ${error instanceof Error ? error.message.split("\n")[0] : "formatter failed"}`);
        return [];
    }
    finally {
        clearTimeout(timer);
        subscription.dispose();
        cancellation.dispose();
    }
}
function registerEmbeddedFormatting(context, output) {
    if (!vscode.languages?.registerDocumentFormattingEditProvider)
        return;
    const running = new Set();
    context.subscriptions.push(vscode.languages.registerDocumentFormattingEditProvider([{ language: "markdown" }, { language: "quarto" }], {
        async provideDocumentFormattingEdits(document, options, token) {
            const key = document.uri.toString();
            if (running.has(key))
                return [];
            running.add(key);
            try {
                return await embeddedDocumentEdits(document, options, token, output);
            }
            finally {
                running.delete(key);
            }
        },
    }));
}
//# sourceMappingURL=embeddedFormatting.js.map