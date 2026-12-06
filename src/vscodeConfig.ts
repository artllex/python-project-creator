import type {
  ProjectOptions,
  ProjectEnvironmentContext,
  ProjectTarget,
  QuartoRuntime,
} from "./models";
import { hasModule } from "./moduleGraph";
import { quartoBinDirectory } from "./quartoRuntime";
import { recommendedExtensionIds } from "./vscodeExtensions";

export function renderVscodeSettings(
  target: ProjectTarget,
  options: ProjectOptions & ProjectEnvironmentContext,
  quarto: QuartoRuntime | undefined,
): string {
  const interpreterPath =
    options.projectManager === "conda"
      ? "${workspaceFolder}/.conda"
      : "${workspaceFolder}/.venv";
  const settings: Record<string, unknown> = {
    "python-envs.workspaceSearchPaths": [
      options.projectManager === "conda" ? "./.conda" : "./.venv",
    ],
  };

  if (target.kind === "wsl")
    settings["python.defaultInterpreterPath"] = interpreterPath + "/bin/python";

  if (options.javaHome)
    settings[
      target.kind === "windows"
        ? "terminal.integrated.env.windows"
        : "terminal.integrated.env.linux"
    ] = { JAVA_HOME: options.javaHome };
  if (options.projectManager === "conda" && options.condaExecutable)
    settings["python.condaPath"] = options.condaExecutable;

  if (hasModule(options.modules, "ruff")) {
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

  if (hasModule(options.modules, "quarto")) {
    if (quarto) settings["quarto.path"] = quarto.executable;
    const binDir = quartoBinDirectory(quarto);
    if (target.kind === "windows") {
      settings["terminal.integrated.env.windows"] = {
        ...(options.javaHome ? { JAVA_HOME: options.javaHome } : {}),
        QUARTO_PYTHON:
          options.projectManager === "conda"
            ? "${workspaceFolder}\\.conda\\python.exe"
            : "${workspaceFolder}\\.venv\\Scripts\\python.exe",
        ...(binDir ? { PATH: `${binDir};${"${env:PATH}"}` } : {}),
      };
    } else {
      settings["terminal.integrated.env.linux"] = {
        ...(options.javaHome ? { JAVA_HOME: options.javaHome } : {}),
        QUARTO_PYTHON:
          options.projectManager === "conda"
            ? "${workspaceFolder}/.conda/bin/python"
            : "${workspaceFolder}/.venv/bin/python",
        ...(binDir ? { PATH: `${binDir}:${"${env:PATH}"}` } : {}),
      };
    }
  }

  return `${JSON.stringify(settings, null, 2)}\n`;
}

export function renderVscodeExtensions(options: ProjectOptions): string {
  return `${JSON.stringify(
    { recommendations: recommendedExtensionIds(options) },
    null,
    2,
  )}\n`;
}
