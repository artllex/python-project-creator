# PDM

PDM manages project libraries, the local .venv and pdm.lock. pyproject.toml
describes the requirements; the lock records the selected library versions.
The Python manager chosen in the wizard supplies the interpreter separately.

## First check

Open Terminal > New Terminal at the project root containing pyproject.toml.
If PDM is not recognized, first follow
[Tool command not found](../project/vscode.md#tool-command-not-found).

pdm sync -G :all
pdm run python --version
pdm run python -c "import {{packageName}}; print({{packageName}}.__name__)"

Expected result: the project's Python version, then {{packageName}}.
sync installs from the lock; -G :all includes the development groups.
pdm run runs inside this project's environment without manual activation.
For files-only projects, synchronization installs the previously skipped packages.

## Add and remove libraries

These are separate examples: choose the operation you need. Update commands
later in this guide apply to a library that is still declared in the project.

pdm add httpx
pdm add --dev hypothesis
pdm remove httpx

Runtime packages are needed by your application; development packages support
its tests and checks. Add Modules also supplies creator configuration and guides.

## Check or update the lock

pdm lock --check

A successful check reports no mismatch. If you intentionally change requirements,
run pdm lock -G :all, then pdm sync -G :all. Use pdm update httpx for an
intentional package upgrade and review the resulting diff.
Commit pdm.lock and pdm.toml. Do not commit .venv or .pdm-python:
the latter contains a machine-specific interpreter path.

## If something fails

- PDM uses the wrong Python: inspect pdm info and the selected local environment.
  The creator sets venv.in_project and python.use_venv locally.
- Import fails after files-only creation: run the sync command above.
- Lock mismatch: reconcile requirements and lock deliberately rather than
  deleting the exact Python pin to bypass checks.

## Learn more

https://pdm-project.org/en/latest/usage/project/
