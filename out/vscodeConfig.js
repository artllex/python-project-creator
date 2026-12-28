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
        if (!(0, moduleGraph_1.hasModule)(options.modules, "ruff"))
            settings["[python]"] = {
                "editor.formatOnSave": false,
                "editor.codeActionsOnSave": {
                    "source.fixAll": "never",
                    "source.organizeImports": "never",
                    "source.fixAll.ruff": "never",
                    "source.organizeImports.ruff": "never",
                },
            };
        const format = (language, formatter) => {
            settings[`[${language}]`] = {
                "editor.defaultFormatter": formatter,
                "editor.formatOnSave": save,
            };
        };
        if (options.editor.documents) {
            settings["json.format.keepLines"] = true;
            for (const language of ["json", "jsonc"])
                format(language, "vscode.json-language-features");
            format("markdown", "arkadiusz-pajda.python-project-creator");
            format("yaml", "esbenp.prettier-vscode");
            format("toml", "tamasfe.even-better-toml");
            if ((0, moduleGraph_1.hasModule)(options.modules, "quarto"))
                format("quarto", "arkadiusz-pajda.python-project-creator");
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
        // Explicit negatives prevent user-profile settings from silently restoring disabled features.
        if (!options.editor.documents)
            for (const language of ["json", "jsonc", "markdown", "yaml", "toml"])
                settings[`[${language}]`] = { "editor.formatOnSave": false };
        if (!options.editor.documents || !(0, moduleGraph_1.hasModule)(options.modules, "quarto"))
            settings["[quarto]"] = { "editor.formatOnSave": false };
        if (!options.editor.web)
            for (const language of [
                "html",
                "css",
                "scss",
                "javascript",
                "javascriptreact",
                "typescript",
                "typescriptreact",
            ])
                settings[`[${language}]`] = { "editor.formatOnSave": false };
        // Documentation snippets may intentionally be incomplete: inherited code
        // actions must not remove imports independently of the document formatter.
        for (const language of ["markdown", "quarto"]) {
            const settingsForLanguage = settings[`[${language}]`];
            if (settingsForLanguage)
                settingsForLanguage["editor.codeActionsOnSave"] = {
                    "source.fixAll": "never",
                    "source.organizeImports": "never",
                    "source.fixAll.ruff": "never",
                    "source.organizeImports.ruff": "never",
                };
        }
        settings["pythonProjectCreator.embeddedFormatting.enabled"] =
            options.editor.documents;
        const ruff = (0, moduleGraph_1.hasModule)(options.modules, "ruff");
        const fix = ruff &&
            (options.editor.fixOnSave ?? options.editor.formatOnSave === "fix");
        if (!fix) {
            const python = settings["[python]"];
            const actions = python["editor.codeActionsOnSave"];
            actions["source.fixAll"] = "never";
            actions["source.organizeImports"] = "never";
        }
        const notebook = ruff && (0, moduleGraph_1.hasModule)(options.modules, "jupyter");
        settings["notebook.formatOnSave.enabled"] = notebook && save;
        if (notebook)
            settings["notebook.defaultFormatter"] = "charliermarsh.ruff";
        const notebookFix = notebook && fix ? "explicit" : "never";
        settings["notebook.codeActionsOnSave"] = {
            // Cell-by-cell fixes are unsupported by Ruff; use whole-notebook actions.
            "notebook.source.fixAll": "never",
            "notebook.source.organizeImports": "never",
            "notebook.source.fixAll.ruff": notebookFix,
            "notebook.source.organizeImports.ruff": notebookFix,
        };
        settings["python.testing.pytestEnabled"] = (0, moduleGraph_1.hasModule)(options.modules, "pytest");
        settings["python.testing.unittestEnabled"] = false;
        settings["python.analysis.typeCheckingMode"] = options.editor.typeChecking
            ? "basic"
            : "off";
        if (options.editor.typeChecking) {
            settings["python.analysis.typeCheckingMode"] = "basic";
            settings["python.analysis.diagnosticMode"] = "openFilesOnly";
        }
    }
    if (options.template?.ai?.kerasBackend) {
        const key = target.kind === "windows"
            ? "terminal.integrated.env.windows"
            : "terminal.integrated.env.linux";
        settings[key] = {
            ...(settings[key] ?? {}),
            KERAS_BACKEND: options.template.ai.kerasBackend,
        };
    }
    if (options.localEnvironment === false) {
        delete settings["python-envs.workspaceSearchPaths"];
        delete settings["python.defaultInterpreterPath"];
        delete settings["ruff.interpreter"];
        for (const key of [
            "terminal.integrated.env.windows",
            "terminal.integrated.env.linux",
        ]) {
            const env = settings[key];
            if (env)
                delete env.QUARTO_PYTHON;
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
        const title = key.startsWith("[") ||
            key.startsWith("ruff.") ||
            key.startsWith("notebook.") ||
            key.startsWith("pythonProjectCreator.embeddedFormatting.") ||
            key.startsWith("json.format.")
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