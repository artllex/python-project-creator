# Poetry

This is a compact quick reference for the configuration generated in this project.

Poetry manages the local `.venv`, project dependencies and `poetry.lock` for
**{{projectName}}**. Run commands from the directory containing
`pyproject.toml`.

## Install or synchronise the environment

```bash
poetry install
```

## Add dependencies

```bash
poetry add pandas
poetry add "psycopg[binary]"
poetry add --group dev hypothesis
```

## Remove or update dependencies

```bash
poetry remove pandas
poetry update
poetry update pandas
```

## Inspect the environment and dependency graph

```bash
poetry show
poetry show --tree
poetry env info
poetry env list
```

## Run commands inside the project environment

```bash
poetry run python --version
poetry run python -c "import {{packageName}}; print({{packageName}}.__name__)"
poetry run <command>
```

## Lock and validate metadata

```bash
poetry lock
poetry check
```

Prefer `poetry add` and `poetry remove` over manually editing dependency
arrays because Poetry updates both `pyproject.toml` and `poetry.lock`.
