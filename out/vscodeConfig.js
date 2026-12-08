"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.vscodeSettings = vscodeSettings;
exports.renderVscodeExtensions = renderVscodeExtensions;
exports.renderVscodeSettings = renderVscodeSettings;
const moduleGraph_1 = require("./moduleGraph");
const quartoRuntime_1 = require("./quartoRuntime");
const vscodeExtensions_1 = require("./vscodeExtensions");
function vscodeSettings(target, options, quarto) {
    const interpreterPath = options.projectManager === "conda"
        ? "${workspaceFolder}/.conda"
        : "${workspaceFolder}/.venv";
    const settings = {
        "python-envs.workspaceSearchPaths": [
            options.projectManager === "conda" ? "./.conda" : "./.venv",
        ],
    };
    if ((0, moduleGraph_1.hasModule)(options.modules, "databricks"))
        settings["databricks.python.environmentSetup"] = "manual";
    if (target.kind === "wsl")
        settings["python.defaultInterpreterPath"] = interpreterPath + "/bin/python";
    if (options.javaHome)
        settings[target.kind === "windows"
            ? "terminal.integrated.env.windows"
            : "terminal.integrated.env.linux"] = { JAVA_HOME: options.javaHome };
    if (options.projectManager === "conda" && options.condaExecutable)
        settings["python.condaPath"] = options.condaExecutable;
    if ((0, moduleGraph_1.hasModule)(options.modules, "ruff")) {
        settings["ruff.interpreter"] = [
            interpreterPath +
                (target.kind === "wsl"
                    ? "/bin/python"
                    : options.projectManager === "conda"
                        ? "/python.exe"
                        : "/Scripts/python.exe"),
        ];
        settings["[python]"] = {
            "editor.defaultFormatter": "charliermarsh.ruff",
            "editor.formatOnSave": options.editor?.formatOnSave !== "off",
            "editor.codeActionsOnSave": {
                "source.fixAll.ruff": !options.editor ||
                    (options.editor.fixOnSave ?? options.editor.formatOnSave === "fix")
                    ? "explicit"
                    : "never",
                "source.organizeImports.ruff": !options.editor ||
                    (options.editor.fixOnSave ?? options.editor.formatOnSave === "fix")
                    ? "explicit"
                    : "never",
            },
        };
    }
    if ((0, moduleGraph_1.hasModule)(options.modules, "quarto")) {
        if (quarto)
            settings["quarto.path"] = quarto.executable;
        const binDir = (0, quartoRuntime_1.quartoBinDirectory)(quarto);
        if (target.kind === "windows") {
            settings["terminal.integrated.env.windows"] = {
                ...(options.javaHome ? { JAVA_HOME: options.javaHome } : {}),
                QUARTO_PYTHON: options.projectManager === "conda"
                    ? "${workspaceFolder}\\.conda\\python.exe"
                    : "${workspaceFolder}\\.venv\\Scripts\\python.exe",
                ...(binDir ? { PATH: `${binDir};${"${env:PATH}"}` } : {}),
            };
        }
        else {
            settings["terminal.integrated.env.linux"] = {
                ...(options.javaHome ? { JAVA_HOME: options.javaHome } : {}),
                QUARTO_PYTHON: options.projectManager === "conda"
                    ? "${workspaceFolder}/.conda/bin/python"
                    : "${workspaceFolder}/.venv/bin/python",
                ...(binDir ? { PATH: `${binDir}:${"${env:PATH}"}` } : {}),
            };
        }
    }
    if (options.editor) {
        const save = options.editor.formatOnSave !== "off";
        if (!(0, moduleGraph_1.hasModule)(options.modules, "ruff") && !save)
            settings["[python]"] = { "editor.formatOnSave": false };
        const format = (language, formatter) => {
            settings[`[${language}]`] = {
                "editor.defaultFormatter": formatter,
                "editor.formatOnSave": save,
            };
        };
        if (options.editor.documents) {
            for (const language of ["json", "jsonc"])
                format(language, "vscode.json-language-features");
            for (const language of ["markdown", "yaml"])
                format(language, "esbenp.prettier-vscode");
            format("toml", "tamasfe.even-better-toml");
            if ((0, moduleGraph_1.hasModule)(options.modules, "quarto"))
                format("quarto", "quarto.quarto");
        }
        if (options.editor.web)
            for (const language of [
                "html",
                "css",
                "scss",
                "javascript",
                "javascriptreact",
                "typescript",
                "typescriptreact",
            ])
                format(language, "esbenp.prettier-vscode");
        if (options.editor.typeChecking) {
            settings["python.analysis.typeCheckingMode"] = "basic";
            settings["python.analysis.diagnosticMode"] = "openFilesOnly";
        }
    }
    return settings;
}
function renderVscodeExtensions(options) {
    return `${JSON.stringify({ recommendations: (0, vscodeExtensions_1.recommendedExtensionIds)(options) }, null, 2)}\n`;
}
function renderVscodeSettings(target, options, quarto) {
    const settings = vscodeSettings(target, options, quarto);
    if (!options.editor)
        return JSON.stringify(settings, null, 2) + "\n";
    const groups = new Map();
    for (const [key, value] of Object.entries(settings)) {
        const title = key.startsWith("[") || key.startsWith("ruff.")
            ? "Formatting and explicit save actions"
            : key.startsWith("python.analysis.")
                ? "Type analysis"
                : key.startsWith("quarto.") || key.startsWith("terminal.")
                    ? "Project runtimes"
                    : "Python environment and integrations";
        if (!groups.has(title))
            groups.set(title, {});
        groups.get(title)[key] = value;
    }
    return ("{\n" +
        [...groups]
            .map(([title, values]) => "  // " + title + "\n" + JSON.stringify(values, null, 2).slice(2, -2))
            .join(",\n\n") +
        "\n}\n");
}
//# sourceMappingURL=vscodeConfig.js.map