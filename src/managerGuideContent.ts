import type { ProjectOptions, PythonProvider } from "./models";
import { managerLabel } from "./managerPolicy";

export type GuideOptions = Pick<
  ProjectOptions,
  "projectName" | "packageName" | "pythonVersion"
> &
  Partial<
    Pick<
      ProjectOptions,
      "projectManager" | "pythonProvider" | "pythonExecutable"
    >
  >;
export function pythonGuide(options: GuideOptions): string {
  const provider: PythonProvider = options.pythonProvider ?? "uv";
  const minor = options.pythonVersion.split(".").slice(0, 2).join(".");
  const commands: Record<PythonProvider, string> = {
    uv: `uv python list --only-installed\nuv python find --managed-python`,
    poetry: `poetry python list --managed ${minor}`,
    pdm: `pdm python list`,
    hatch: `hatch python show\nhatch python find ${minor}`,
    conda: "conda run --no-capture-output --prefix .conda python --version",
    existing:
      "Use the full interpreter path you selected to run python --version.",
  };
  return `# Python\n\nPython manager: ${provider === "existing" ? "Existing Python interpreter" : managerLabel(provider)}.\n${options.pythonExecutable ? `Selected interpreter: ${options.pythonExecutable}.\n` : ""}Requested version: ${options.pythonVersion}. The exact resolved patch is stored\nin .python-version and .python-project-creator.json.\n\n## Inspect\n\n${commands[provider]}\n\n## Keep the pin\n\nA minor request resolves to the latest stable CPython patch offered by the\nselected provider. Available patches can differ between providers. An exact\nrequest must match exactly; the creator checks the executable and version.\nAdd Modules reuses the recorded interpreter and does not upgrade the patch.\nChanging .python-version alone does not recreate or switch an existing environment.\n\n${provider === "poetry" ? "Poetry marks Python installation as experimental. Its version catalogue can lag other providers.\n" : ""}${provider === "hatch" ? "Hatch offers named distributions, commonly minor lines. An exact patch is reused when installed; unsupported exact requests fail rather than installing a different patch. Choose uv, PDM or an existing interpreter for a patch Hatch does not offer.\n" : ""}${provider === "conda" ? "Conda installs Python in .conda and also manages the project environment. It is not combined with another Python provider.\n" : ""}`;
}
