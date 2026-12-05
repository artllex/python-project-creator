# Ruff

This is a compact quick reference for the configuration generated in this project.

Ruff configuration is stored in `pyproject.toml`.

## Check code

```bash
{{run}} ruff check .
```

## Apply safe automatic fixes

```bash
{{run}} ruff check --fix .
```

## Format code or verify formatting

```bash
{{run}} ruff format .
{{run}} ruff format --check .
```

VS Code is configured to use Ruff as the Python formatter when this module is
selected.
