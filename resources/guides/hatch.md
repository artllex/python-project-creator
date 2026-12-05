# Hatch

Run these commands from the directory containing pyproject.toml.

## Install and run

hatch env lock default
hatch dep sync
hatch run python -m pip install --no-deps --editable .
hatch run python --version

## Add packages

Edit project.dependencies in pyproject.toml for runtime packages. Add development
tools to dependency-groups.dev. Then run hatch env lock default and hatch dep sync.
Hatch does not use a hatch add command.

## Environment and lock

This adapter uses Hatch 1.18 locking APIs; use Hatch 1.18.2 or newer.
The default environment is configured at .venv with dependency-groups = ["dev"]
and locked = true, installer = "uv" and locker = "uv". Hatch uses its uv backend
for locked synchronization. Files-only creates the empty environment and config
but defers locking, since hatch env lock also installs dependencies.
The editable install also registers the project after the empty files-only environment.
Commit pylock.toml and .python-version. Do not commit .venv.
The creator supplies the selected interpreter through HATCH_PYTHON during setup.
