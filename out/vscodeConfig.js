"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderVscodeSettings = renderVscodeSettings;
exports.renderVscodeExtensions = renderVscodeExtensions;
const moduleGraph_1 = require("./moduleGraph");
const quartoRuntime_1 = require("./quartoRuntime");
const vscodeExtensions_1 = require("./vscodeExtensions");
function renderVscodeSettings(target, options, quarto) {
    const interpreterPath = options.projectManager === "conda"
        ? "${workspaceFolder}/.conda"
        : "${workspaceFolder}/.venv";
    const settings = {
        "python-envs.workspaceSearchPaths": [
            options.projectManager === "conda" ? "./.conda" : "./.venv",
        ],
    };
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
            "editor.formatOnSave": true,
            "editor.codeActionsOnSave": {
                "source.fixAll.ruff": "explicit",
                "source.organizeImports.ruff": "explicit",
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
    return `${JSON.stringify(settings, null, 2)}\n`;
}
function renderVscodeExtensions(options) {
    return `${JSON.stringify({ recommendations: (0, vscodeExtensions_1.recommendedExtensionIds)(options) }, null, 2)}\n`;
}
//# sourceMappingURL=vscodeConfig.js.map