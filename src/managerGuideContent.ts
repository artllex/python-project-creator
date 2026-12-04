import type { ProjectOptions, ProjectManager, PythonProvider } from "./models";
import { managerLabel, runPrefix } from "./managerPolicy";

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
export function managerGuide(manager: ProjectManager): string {
  const intro = `# ${managerLabel(manager)}\n\nRun these commands from the directory containing pyproject.toml.\n\n`;
  if (manager === "uv")
    return (
      intro +
      `## Install and run\n\nuv sync\nuv run python --version\n\n## Add packages\n\nuv add httpx\nuv add --dev ruff\n\n## Lock\n\nuv lock\n\nCommit uv.lock and .python-version; do not commit .venv.\n`
    );
  if (manager === "pdm")
    return (
      intro +
      `## Install and run\n\npdm sync -G :all\npdm run python --version\n\n## Add packages\n\npdm add httpx\npdm add --dev ruff\n\n## Lock\n\npdm lock -G :all\n\nPDM owns the local .venv and pdm.lock. The creator selects the exact interpreter\nand sets venv.in_project and python.use_venv locally. Do not commit .pdm-python,\nwhich records a machine-specific interpreter path. Commit pdm.lock.\n`
    );
  if (manager === "hatch")
    return (
      intro +
      `## Install and run\n\nhatch env lock default\nhatch dep sync\nhatch run python -m pip install --no-deps --editable .\nhatch run python --version\n\n## Add packages\n\nEdit project.dependencies in pyproject.toml for runtime packages. Add development\ntools to dependency-groups.dev. Then run hatch env lock default and hatch dep sync.\nHatch does not use a hatch add command.\n\n## Environment and lock\n\nThis adapter uses Hatch 1.18 locking APIs; use Hatch 1.18.2 or newer.\nThe default environment is configured at .venv with dependency-groups = ["dev"]\nand locked = true, installer = "uv" and locker = "uv". Hatch uses its uv backend
for locked synchronization. Files-only creates the empty environment and config
but defers locking, since hatch env lock also installs dependencies.
The editable install also registers the project after the empty files-only environment.\nCommit pylock.toml and .python-version. Do not commit .venv.\nThe creator supplies the selected interpreter through HATCH_PYTHON during setup.\n`
    );
  if (manager === "conda")
    return (
      intro +
      `## Install and run\n\nconda env update --prefix .conda --file environment.yml\nconda run --no-capture-output --prefix .conda python --version\n\n## Add packages\n\nUse Add Modules for supported modules. For manual native dependencies, edit\nenvironment.yml and update the environment. The creator preserves existing\nconstraints. Native packages use the conda-forge channel. Requirements missing\nthere, including PyPI-specific extras or markers, need explicit approval for\nthe pip subsection. Do not put database passwords in this file.\n\n## Python and environment\n\nConda owns Python and the .conda environment. PYTHONNOUSERSITE=1 isolates user-site packages.\nThe creator installs the project itself through pip with --no-deps, after\nConda has installed the selected dependencies.\n\n## Reproduction\n\nCommit environment.yml and the platform-specific installed snapshot\nenvironment/conda-explicit.txt. This explicit file describes native installed\npackages for the current platform, not a universal cross-platform lock.\nenvironment/pip-snapshot.txt is a diagnostic inventory, including packages\nvisible to pip; do not replay it over native Conda packages blindly.\n\nFiles-only creates Python and pip but skips declared project packages. In that\ncase the installed snapshot does not claim to lock the uninstalled specification.\nTo install packages later, update from environment.yml, then run:\n\nconda run --no-capture-output --prefix .conda python -m pip install --no-deps --editable .\n\nNever run conda update python as part of Add Modules. The exact manifest pin\nis retained; reconcile intentional Python changes before adding modules.\n`
    );
  return intro;
}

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

export function adaptGuide(text: string, manager: ProjectManager): string {
  const install: Record<ProjectManager, string> = {
    uv: "uv sync",
    poetry: "poetry install",
    pdm: "pdm sync -G :all",
    hatch:
      "hatch env lock default\nhatch dep sync\nhatch run python -m pip install --no-deps --editable .",
    conda:
      "conda env update --prefix .conda --file environment.yml\nconda run --no-capture-output --prefix .conda python -m pip install --no-deps --editable .",
  };
  text = text
    .replaceAll("poetry run", runPrefix(manager))
    .replaceAll("poetry install", install[manager]);
  text = text.replace(/poetry add (.+)/g, (_match, args: string) => {
    if (manager === "uv" || manager === "pdm")
      return `${manager} add ${args.replace("--group dev", "--dev")}`;
    return `# Add ${args} to ${manager === "conda" ? "environment.yml" : "pyproject.toml"}, then:\n${install[manager]}`;
  });
  text = text.replaceAll("Python, Poetry", "Python, " + managerLabel(manager));
  if (manager === "conda")
    text = text
      .replaceAll(".venv\\Scripts\\python.exe", ".conda\\python.exe")
      .replaceAll(".venv/bin/python", ".conda/bin/python")
      .replaceAll(".venv", ".conda");
  return text;
}
