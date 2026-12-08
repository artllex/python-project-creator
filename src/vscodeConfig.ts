import type {
  ProjectOptions,
  ProjectEnvironmentContext,
  ProjectTarget,
  QuartoRuntime,
} from "./models";
import { hasModule } from "./moduleGraph";
import { quartoBinDirectory } from "./quartoRuntime";
import { recommendedExtensionIds } from "./vscodeExtensions";

export function vscodeSettings(
  target: ProjectTarget,
  options: ProjectOptions & ProjectEnvironmentContext,
  quarto: QuartoRuntime | undefined,
): Record<string, unknown> {
  const interpreterPath =
    options.projectManager === "conda"
      ? "${workspaceFolder}/.conda"
      : "${workspaceFolder}/.venv";
  const settings: Record<string, unknown> = {
    "python-envs.workspaceSearchPaths": [
      options.projectManager === "conda" ? "./.conda" : "./.venv",
    ],
  };

  if (hasModule(options.modules, "databricks"))
    settings["databricks.python.environmentSetup"] = "manual";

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
      "editor.formatOnSave": options.editor?.formatOnSave !== "off",
      "editor.codeActionsOnSave": {
        "source.fixAll.ruff":
          !options.editor ||
          (options.editor.fixOnSave ?? options.editor.formatOnSave === "fix")
            ? "explicit"
            : "never",
        "source.organizeImports.ruff":
          !options.editor ||
          (options.editor.fixOnSave ?? options.editor.formatOnSave === "fix")
            ? "explicit"
            : "never",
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

  if (options.editor) {
    const save = options.editor.formatOnSave !== "off";
    if (!hasModule(options.modules, "ruff") && !save)
      settings["[python]"] = { "editor.formatOnSave": false };
    const format = (language: string, formatter: string): void => {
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
      if (hasModule(options.modules, "quarto"))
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

export function renderVscodeExtensions(options: ProjectOptions): string {
  return `${JSON.stringify(
    { recommendations: recommendedExtensionIds(options) },
    null,
    2,
  )}\n`;
}

export function renderVscodeSettings(
  target: ProjectTarget,
  options: ProjectOptions & ProjectEnvironmentContext,
  quarto: QuartoRuntime | undefined,
): string {
  const settings = vscodeSettings(target, options, quarto);
  if (!options.editor) return JSON.stringify(settings, null, 2) + "\n";
  const groups = new Map<string, Record<string, unknown>>();
  for (const [key, value] of Object.entries(settings)) {
    const title =
      key.startsWith("[") || key.startsWith("ruff.")
        ? "Formatting and explicit save actions"
        : key.startsWith("python.analysis.")
          ? "Type analysis"
          : key.startsWith("quarto.") || key.startsWith("terminal.")
            ? "Project runtimes"
            : "Python environment and integrations";
    if (!groups.has(title)) groups.set(title, {});
    groups.get(title)![key] = value;
  }
  return (
    "{\n" +
    [...groups]
      .map(
        ([title, values]) =>
          "  // " + title + "\n" + JSON.stringify(values, null, 2).slice(2, -2),
      )
      .join(",\n\n") +
    "\n}\n"
  );
}
