# mypy

This is a compact quick reference for the configuration generated in this project.

Static type-checking configuration is stored in `pyproject.toml`.

## Check the source package

```bash
{{run}} mypy src/{{packageName}}
```

## Check one file

```bash
{{run}} mypy src/{{packageName}}/module.py
```

Use annotations on public functions and important data structures. The generated
configuration intentionally tolerates missing type information in third-party
libraries while still checking your own function bodies.
