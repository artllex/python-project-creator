# Hatch

Hatch manages this project's .venv, runs commands and supports builds.
pyproject.toml holds requirements and environment settings; pylock.toml records
locked dependencies. This adapter requires Hatch 1.18.2 or newer.

## First check

Open Terminal > New Terminal at the project root containing pyproject.toml.
If Hatch is not recognized, follow
[Tool command not found](../project/vscode.md#tool-command-not-found).

hatch env lock default
hatch dep sync
hatch run python -m pip install --no-deps --editable .
hatch run python --version
hatch run python -c "import {{packageName}}; print({{packageName}}.__name__)"

Expected result: the project's Python version, then {{packageName}}.
The lock operation also installs packages. Files-only creation therefore
defers locking; the commands above finish setup. The editable install makes
your source package importable without installing its dependencies twice.

## Add a library

Hatch has no hatch add command. For a runtime library, add a quoted requirement
such as "httpx" to the existing project.dependencies array in pyproject.toml.
For a development tool, add it to the existing dependency-groups.dev array.
Keep the existing entries and TOML syntax, then rerun the setup commands above.
To remove a library, remove its requirement and synchronize again.
Add Modules performs supported module configuration for you.

## Understand the environment

The default environment lives at .venv, includes the dev group, and uses
locked=true, installer="uv" and locker="uv". Hatch uses uv internally for
locking/synchronization even if Hatch itself was installed directly.
The creator supplies the selected interpreter through HATCH_PYTHON during setup.
Do not delete the environment or change its Python casually: keep the exact pin.
Commit pylock.toml and .python-version; do not commit .venv.

## If something fails

- Missing pylock.toml after files-only: run hatch env lock default.
- Unsupported locking command: check hatch --version against the requirement above.
- Import fails: complete the editable-install step from the project root.

## Learn more

https://hatch.pypa.io/latest/environment/
