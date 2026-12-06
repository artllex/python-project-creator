# Ruff

Ruff checks Python code for common mistakes and applies consistent formatting.
Lint checks code rules; formatting changes its layout. Neither runs your tests.
Open Terminal > New Terminal at the project root before using the commands.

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

## VS Code executable discovery

The creator sets ruff.interpreter to the project Python executable. This is
different from python.defaultInterpreterPath, which can name an environment
directory. If Ruff reports an executable lookup error, inspect its Output log
and confirm the Python file exists. Existing custom Ruff settings are preserved.
See https://docs.astral.sh/ruff/editors/settings/#interpreter.

## Read the result

All checks passed! means the lint check found no enabled-rule violations.
A report such as path:line:column identifies where to look; its rule code
describes the issue. --fix changes files for supported fixes; review git diff.
ruff format changes files, while ruff format --check only reports differences.
A message that files are already formatted is success.

If Ruff cannot be found, install dependencies using your manager guide.
If only the editor fails, open View > Output and select Ruff to inspect its log.

## Learn more

https://docs.astral.sh/ruff/tutorial/
