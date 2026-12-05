# uv

Run these commands from the directory containing pyproject.toml.

## Install and run

uv sync
uv run python --version

## Add packages

uv add httpx
uv add --dev ruff

## Lock

uv lock

Commit uv.lock and .python-version; do not commit .venv.
