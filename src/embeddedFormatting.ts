import { stat } from "node:fs/promises";
import { FormatResultCache } from "./formatResultCache";
import * as vscode from "vscode";
import { win32, posix } from "node:path";
import * as prettier from "prettier";
import { formatCodeFences, restoreFenceBodies } from "./embeddedCode";
import { runProcess } from "./processRunner";
import { runWslScript } from "./wslRunner";
import { createProjectTarget } from "./platform";
import { environmentPython } from "./tooling";
import { parseManifest } from "./projectAdoption";
import { readText, uriExists } from "./workspaceFs";

const resultCache = new FormatResultCache();
const parsers: Record<string, string> = {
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
const extensions: Record<string, string> = {
  javascript: "js",
  typescript: "ts",
};
// Subprocess stdout contains document text. Never send it to the output channel.
const silent = {
  append() {},
  appendLine() {},
} as unknown as vscode.OutputChannel;

export async function embeddedDocumentEdits(
  document: vscode.TextDocument,
  options: vscode.FormattingOptions,
  token: vscode.CancellationToken,
  output: vscode.OutputChannel,
): Promise<vscode.TextEdit[]> {
  if (
    !vscode.workspace.isTrusted ||
    !["markdown", "quarto"].includes(document.languageId)
  )
    return [];
  const config = vscode.workspace.getConfiguration(
    "pythonProjectCreator",
    document.uri,
  );
  if (!config.get<boolean>("embeddedFormatting.enabled", true)) return [];
  const folder = vscode.workspace.getWorkspaceFolder(document.uri);
  if (!folder || document.uri.scheme === "untitled") return [];
  const manifestUri = vscode.Uri.joinPath(
    folder.uri,
    ".python-project-creator.json",
  );
  if (!(await uriExists(manifestUri))) return [];
  let manifest: ReturnType<typeof parseManifest>;
  try {
    manifest = parseManifest(await readText(manifestUri));
  } catch {
    output.appendLine("Embedded formatting skipped: invalid PPC manifest.");
    return [];
  }
  const version = document.version;
  const source = document.getText();
  if (source.length > 200_000) {
    output.appendLine(
      "Embedded formatting skipped: document exceeds 200,000 characters.",
    );
    return [];
  }
  const target = createProjectTarget(folder.uri);
  const path = target.kind === "windows" ? win32 : posix;
  const filename =
    target.kind === "windows"
      ? document.uri.fsPath
      : target.linuxPath + document.uri.path.slice(folder.uri.path.length);
  const cwd = path.dirname(filename);
  const localFilename =
    target.kind === "wsl" && process.platform === "win32"
      ? target.uncPath +
        document.uri.path.slice(folder.uri.path.length).replaceAll("/", "\\")
      : document.uri.fsPath;
  const python = environmentPython(target, manifest.projectManager ?? "uv");
  const cancellation = new vscode.CancellationTokenSource();
  const subscription = token.onCancellationRequested(() =>
    cancellation.cancel(),
  );
  const timer = setTimeout(() => cancellation.cancel(), 12_000);
  const cancelled = () =>
    token.isCancellationRequested ||
    cancellation.token.isCancellationRequested ||
    document.version !== version ||
    document.isClosed;
  const report = (message: string) =>
    output.appendLine(`Embedded formatting: ${message}`);
  const failed = new Set<string>();
  const run = async (
    command: string,
    args: string[],
    input: string,
  ): Promise<string> => {
    const result =
      target.kind === "windows" || process.platform !== "win32"
        ? await runProcess(command, args, {
            cwd,
            stdin: input,
            output: silent,
            token: cancellation.token,
            timeoutMs: 4000,
            maxOutputBytes: 1_000_000,
          })
        : await runWslScript(
            target,
            `set -euo pipefail\ncd -- "$1"; shift\nprintf '%s' '${Buffer.from(input).toString("base64")}' | base64 --decode | "$@"\n`,
            [cwd, command, ...args],
            silent,
            cancellation.token,
            4000,
          );
    return result.stdout;
  };
  try {
    // Local config may load project plugins, so this path is trust-gated above.
    // For WSL, read configuration through its UNC path in the Windows UI host.
    const localConfig = await prettier.resolveConfig(localFilename, {
      editorconfig: true,
      useCache: false,
    });
    const preferences = vscode.workspace.getConfiguration(
      "prettier",
      document.uri,
    );
    const userOptions: Record<string, unknown> = {};
    for (const option of (await prettier.getSupportInfo()).options) {
      if (!option.name) continue;
      const value = preferences.get(option.name);
      if (value !== undefined) userOptions[option.name] = value;
    }
    const prettierOptions: prettier.Options = {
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
    text = restoreFenceBodies(source, text);
    const stamps: string[] = [];
    const fsPath = process.platform === "win32" ? win32 : posix;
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
      stamps.push(
        ...(await Promise.all(
          names.map(async (name) => {
            const filename = fsPath.join(current, name);
            try {
              const value = await stat(filename);
              return `${filename}:${value.mtimeMs}:${value.size}`;
            } catch {
              return filename + ":missing";
            }
          }),
        )),
      );
      const parent = fsPath.dirname(directory);
      if (parent === directory) break;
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
    const formatBlock = async (
      language: string,
      code: string,
    ): Promise<string | undefined> => {
      if (failed.has(language) || cancelled()) return undefined;
      try {
        if (parsers[language]) {
          const blockFilename =
            localFilename + "." + (extensions[language] ?? language);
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
            report(
              "Python block preserved: Ruff was not selected for this project.",
            );
            return undefined;
          }
          return await run(
            python,
            ["-m", "ruff", "format", "--stdin-filename", filename + ".py", "-"],
            code,
          );
        }
        if (language === "sql")
          return await run(
            python,
            [
              "-m",
              "sqlfluff",
              "format",
              "--templater",
              "raw",
              "--stdin-filename",
              filename + ".sql",
              "-",
            ],
            code,
          );
        if (language === "r")
          return await run(
            config.get<string>("embeddedFormatting.rExecutable", "Rscript"),
            [
              "--vanilla",
              "-e",
              'cat(paste(styler::style_text(readLines(file("stdin"), warn=FALSE)), collapse="\\n"), "\\n", sep="")',
            ],
            code,
          );
        if (language === "julia")
          return await run(
            config.get<string>("embeddedFormatting.juliaExecutable", "julia"),
            [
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
            ],
            code,
          );
        failed.add(language);
        report(
          `${language} blocks preserved: no formatter is available for this host.`,
        );
      } catch {
        report(
          `${language} block preserved: formatter missing, syntax rejected or time limit exceeded. Check the project formatter configuration.`,
        );
      }
      return undefined;
    };
    text = await formatCodeFences(
      text,
      async (language, code) => {
        // Resolve overrides before looking in the cache so external config edits
        // take effect immediately, even when the code itself did not change.
        const blockFilename =
          localFilename + "." + (extensions[language] ?? language);
        const overrides = parsers[language]
          ? await prettier.resolveConfig(blockFilename, {
              editorconfig: true,
              useCache: false,
            })
          : null;
        if (!config.get<boolean>("embeddedFormatting.cache", true))
          return formatBlock(language, code);
        return resultCache.format(
          cacheContext + JSON.stringify(overrides),
          language,
          code,
          () => formatBlock(language, code),
        );
      },
      cancelled,
      report,
    );
    if (cancelled() || text === source) return [];
    return [
      vscode.TextEdit.replace(
        new vscode.Range(
          document.positionAt(0),
          document.positionAt(source.length),
        ),
        text,
      ),
    ];
  } catch (error) {
    report(
      `Document preserved: ${error instanceof Error ? error.message.split("\n")[0] : "formatter failed"}`,
    );
    return [];
  } finally {
    clearTimeout(timer);
    subscription.dispose();
    cancellation.dispose();
  }
}

export function registerEmbeddedFormatting(
  context: vscode.ExtensionContext,
  output: vscode.OutputChannel,
): void {
  if (!vscode.languages?.registerDocumentFormattingEditProvider) return;
  const running = new Set<string>();
  context.subscriptions.push(
    vscode.languages.registerDocumentFormattingEditProvider(
      [{ language: "markdown" }, { language: "quarto" }],
      {
        async provideDocumentFormattingEdits(document, options, token) {
          const key = document.uri.toString();
          if (running.has(key)) return [];
          running.add(key);
          try {
            return await embeddedDocumentEdits(
              document,
              options,
              token,
              output,
            );
          } finally {
            running.delete(key);
          }
        },
      },
    ),
  );
}
