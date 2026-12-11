import type { ProjectOptions, PythonProvider } from "./models";
import { managerLabel } from "./managerPolicy";

export type GuideOptions = Pick<
  ProjectOptions,
  "projectName" | "packageName" | "pythonVersion"
> &
  Partial<
    Pick<
      ProjectOptions,
      | "projectManager"
      | "pythonProvider"
      | "pythonExecutable"
      | "template"
      | "modules"
    >
  >;
export function pythonGuideValues(
  options: GuideOptions,
): Record<string, string> {
  const provider: PythonProvider = options.pythonProvider ?? "uv";
  const minor = options.pythonVersion.split(".").slice(0, 2).join(".");
  const commands: Record<PythonProvider, string> = {
    uv: "uv python list --only-installed\nuv python find --managed-python",
    poetry: `poetry python list --managed ${minor}`,
    pdm: "pdm python list",
    hatch: `hatch python show\nhatch python find ${minor}`,
    conda: "conda run --no-capture-output --prefix .conda python --version",
    existing:
      "Use the full interpreter path you selected to run python --version.",
  };
  const notes: Partial<Record<PythonProvider, string>> = {
    poetry:
      "Poetry marks Python installation as experimental. Its version catalogue can lag other providers.\n",
    hatch:
      "Hatch offers named distributions, commonly minor lines. An exact patch is reused when installed; unsupported exact requests fail rather than installing a different patch. Choose uv, PDM or an existing interpreter for a patch Hatch does not offer.\n",
    conda:
      "Conda installs Python in .conda and also manages the project environment. It is not combined with another Python provider.\n",
  };
  return {
    pythonVersion: options.pythonVersion,
    pythonProviderLabel:
      provider === "existing"
        ? "Existing Python interpreter"
        : managerLabel(provider),
    selectedInterpreter: options.pythonExecutable
      ? `Selected interpreter: ${options.pythonExecutable}.\n`
      : "",
    pythonInspect: commands[provider],
    pythonProviderNote: notes[provider] ?? "",
  };
}
