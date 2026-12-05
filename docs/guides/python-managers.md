# Python managers

The Python manager supplies the interpreter. The project manager installs
libraries and manages the environment. The two wizard questions are separate.

## Available Python managers

- uv downloads managed CPython builds. A minor request uses
  uv python install --upgrade 3.11; an exact request omits --upgrade.
- Poetry downloads CPython through poetry python install. Poetry labels this
  feature experimental. An existing matching managed installation is reused.
- PDM lists available CPython builds, resolves the requested patch, installs it
  through pdm python install and locates its full interpreter path.
- Hatch installs its named Python distributions. A minor request updates that
  distribution. Exact patches can be reused when already installed; a patch
  absent from Hatch's catalogue fails with an error. Choose uv, PDM or an
  existing interpreter for an exact patch Hatch cannot supply.
- Conda installs Python directly inside the project's .conda environment.
  Select Conda for both wizard questions. The wizard asks before changing
  a conflicting choice.
- Existing Python uses a full interpreter path supplied by the user. It does
  not install Python. The executable must belong to Windows or the selected
  WSL distribution, as appropriate.

pyenv, mise and other tools can supply an interpreter through Existing Python.
Their own installation and version-management commands are not automated.

## Versions and pins

Enter 3.11 for the latest stable CPython patch offered by the selected provider,
or a complete version for an exact patch. Providers have different catalogues:
their newest patch can differ. The creator verifies the actual executable and
stores the resolved version in .python-version and the manifest.

Add Modules reuses pythonExecutable and pythonResolved. It does not update the
Python provider or upgrade the patch. If the executable disappeared or the
environment uses another version, the operation stops. Reconcile the environment
and manifest before retrying; changing .python-version alone does not switch it.

The Python range in pyproject.toml covers the selected minor line. It describes
package compatibility; .python-version and the manifest record the exact setup.

## Windows and WSL

Tool checks and Python downloads run in the target environment. A Windows
installation does not satisfy a WSL requirement. In WSL, provide Linux paths,
such as /home/user/tools/python/bin/python3. On Windows, use an absolute Windows
path. Open WSL projects through Remote WSL to use their interpreter in VS Code.

The advanced pythonProjectCreator.toolPaths setting accepts Windows or Linux
tool paths. Keys look like windows.pdm or wsl.Ubuntu-22.04.hatch.
The selected Python executable is stored separately in the project manifest.

## Missing tools

uv installation requires approval. Poetry, PDM and Hatch can be installed using
With uv or Direct installation, selected in Extension Settings or through
Python Project Creator: Configure Tool Installation. An existing executable
can always be selected instead. See [tool installation mode](tool-installation.md).
Installing a manager program does not select it as the project Python provider.

For Conda, install an appropriate distribution first and select its executable,
or configure toolPaths. The extension does not download a Conda distribution or
accept licence terms automatically. On Windows select Scripts/conda.exe;
on Linux select bin/conda. Selecting a path does not change the global PATH.

## References

- [uv Python versions](https://docs.astral.sh/uv/guides/install-python/)
- [Poetry Python commands](https://python-poetry.org/docs/cli/#python)
- [PDM project and Python management](https://pdm-project.org/en/latest/usage/project/)
- [Hatch Python management](https://hatch.pypa.io/latest/tutorials/python/manage/)
- [Conda Python management](https://docs.conda.io/projects/conda/en/latest/user-guide/tasks/manage-python.html)

Executable paths selected in a dialog are remembered for the current extension
session and revalidated before reuse. Windows and each WSL distribution have
separate selections. Use toolPaths for persistent configuration.


When Conda is selected as Python manager, it is also selected as Project manager.
The Project manager question is skipped; the Conda option explains both roles.

Existing Python is always the first Python manager option, followed by uv,
Poetry, PDM, Hatch and Conda. Remembered choices do not reorder this list.
