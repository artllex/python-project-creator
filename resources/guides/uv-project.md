# uv

uv manages this project's libraries and local .venv environment. uv.lock records
resolved versions; pyproject.toml describes the project and its requirements.
The Python manager selected in the wizard supplies Python separately.

## First check

Open Terminal > New Terminal in VS Code. Work in the project root containing
pyproject.toml. For a files-only project, install dependencies first:

uv sync
uv run python --version
uv run python -c "import {{packageName}}; print({{packageName}}.__name__)"

Expected result: the project's Python version, then {{packageName}}.
uv run executes a command inside the project environment, without requiring
manual activation. uv sync makes that environment match the project lock.

## Add and remove libraries

These are separate examples: choose the operation you need. Update commands
later in this guide apply to a library that is still declared in the project.

uv add httpx
uv add --dev hypothesis
uv remove httpx

The first command adds a runtime library; --dev adds a development-only tool.
These commands update the requirements, lock and environment together.
Use Add Modules to get the creator's configuration, examples and guide as well.

## Check or update the lock

uv lock --check

A successful check exits without a mismatch error. After an intentional
requirements change, use uv lock. To intentionally upgrade a package, use
uv lock --upgrade-package httpx, then uv sync. Review the diff before committing.
Commit uv.lock and .python-version; do not commit .venv.

## If something fails

- uv is not recognized: see [VS Code](../project/vscode.md#tool-command-not-found).
- Import fails: run uv sync from the correct root and check the package name.
- Changing the Python pin alone does not recreate an existing environment.
  Add Modules preserves the recorded patch rather than upgrading it.

## Learn more

https://docs.astral.sh/uv/guides/projects/


## Slow or interrupted downloads

For Python installation and uv lock/sync, PPC uses a 120-second HTTP read timeout and 30-second connection timeout by default. Existing timeout aliases and retry settings take precedence. Settings apply to child processes only. A transient failure triggers one automatic retry using existing files and the download cache. If both attempts fail, choose Retry download in VS Code to continue the same operation or Stop. Certificates, authentication errors and incompatible requirements are not retried automatically. Cancel remains available; no terminal environment changes are necessary. Permanent outages still require restoring connectivity.
