# Tool installation mode

Open the extension's gear menu and choose Extension Settings, then find
Tool Installation Mode. You can also run:

Python Project Creator: Configure Tool Installation

Choose With uv or Direct installation. The setting is saved at user level
and takes effect at the next missing-tool installation without restarting VS Code.
With uv is the default, preserving the previous installation policy.

## With uv

Poetry, PDM and Hatch are installed with uv tool install into isolated tool
environments. If uv itself is missing, its installation requires approval too.

## Direct installation

Hatch is downloaded as the official standalone binary for Windows or Linux/WSL.
Poetry and PDM are installed with Python and pip into dedicated tool environments,
separate from project environments. This method does not invoke uv.

Poetry/PDM direct installation requires an existing Python 3.10+ and working
venv/pip support. The creator does not install system Python or operating-system
packages automatically to satisfy that prerequisite. Failure shows the cause;
it does not silently fall back to uv. On Windows the installer checks py -3,
python and python3. WSL uses python3 in that distribution.

Windows tool installations live under LOCALAPPDATA/PythonProjectCreator/tools.
WSL Poetry/PDM installations live under ~/.local/share/python-project-creator/tools;
standalone Hatch is placed at ~/.local/bin/hatch. Global PATH is not modified.
Use full executable paths in terminals if these directories are not on PATH.
An existing destination is not overwritten automatically.

## Scope

Existing working tools are reused, regardless of how they were installed.
Changing mode does not reinstall or remove tools or switch a project's managers.
Select executable and Cancel remain available. Every installation still requires
approval. Windows and each WSL distribution are detected independently.

This setting controls installation of the manager programs, not installation
of project libraries or selection of the Python provider. Selecting uv as a
project/Python manager still requires uv. Generated Hatch projects currently
also use uv internally for lock/sync; Direct installation does not remove that
backend choice. Conda distribution installation remains manual and is outside
this setting. No project virtual environment is used to host manager programs.

## Validation

The setting, global persistence, cancellation and mode routing have regression
coverage. Real direct installation is checked separately in isolated test directories
on Windows and WSL; these tests do not alter global PATH or user preferences.

## References

- https://hatch.pypa.io/latest/install/
- https://python-poetry.org/docs/#installation
- https://pdm-project.org/en/latest/#installation

Verified on 5 December 2026: npm run verify 53/53; real VS Code host with the
configuration command; six direct installations (three tools on Windows and WSL).
Installed versions: Hatch 1.18.2, Poetry 2.5.2, PDM 2.29.8. Test destinations
were isolated; global PATH and user settings were not changed by these tests.

Repeat opt-in installer tests after compiling:

    node tests/direct-install.integration.js windows
    node tests/direct-install.integration.js wsl
