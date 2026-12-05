# PDM

Run these commands from the directory containing pyproject.toml.

## Install and run

pdm sync -G :all
pdm run python --version

## Add packages

pdm add httpx
pdm add --dev ruff

## Lock

pdm lock -G :all

PDM owns the local .venv and pdm.lock. The creator selects the exact interpreter
and sets venv.in_project and python.use_venv locally. Do not commit .pdm-python,
which records a machine-specific interpreter path. Commit pdm.lock.
