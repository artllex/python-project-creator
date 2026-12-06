# Poetry

Poetry manages libraries, the local .venv and poetry.lock for this project.
pyproject.toml describes requirements; the lock records selected library versions.
poetry.toml holds local Poetry settings, including the in-project environment.
The Python manager chosen in the wizard supplies the interpreter separately.

## First check

Open Terminal > New Terminal in VS Code, at the root containing pyproject.toml.
If Poetry is not recognized, see
[Tool command not found](../project/vscode.md#tool-command-not-found).

poetry install
poetry run python --version
poetry run python -c "import {{packageName}}; print({{packageName}}.__name__)"

Expected result: the project's Python version, then {{packageName}}.
poetry run uses the project environment without manual activation.
poetry install also installs packages skipped in files-only creation.

## Add and remove libraries

These are separate examples: choose the operation you need. Update commands
later in this guide apply to a library that is still declared in the project.

poetry add httpx
poetry add --group dev hypothesis
poetry remove httpx

The first command adds a runtime dependency; --group dev adds a development
tool. These commands maintain both requirements and lock. Add Modules also
supplies the creator's configuration, examples and guides.

## Inspect and update

poetry show --tree
poetry env info
poetry check --lock

Expected result of the last command: All set!, with no lock mismatch.
Use poetry lock after intentional requirement changes. poetry update httpx
deliberately upgrades that library within its constraints; review the diff.
Commit poetry.lock. Do not commit .venv.

## If something fails

- Import fails: run poetry install from the project root.
- Wrong Python: inspect poetry env info and .python-version before switching.
- A dependency conflict needs compatible constraints; deleting the lock or
  changing Python blindly does not establish a reproducible solution.

## Learn more

https://python-poetry.org/docs/basic-usage/
