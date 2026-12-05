# pytest and coverage

This is a compact quick reference for the configuration generated in this project.

The generated smoke test is `tests/test_smoke.py`. Test configuration is stored
in `pyproject.toml`.

## Run all tests

```bash
{{run}} pytest
```

## Run one file or one test

```bash
{{run}} pytest tests/test_smoke.py
{{run}} pytest tests/test_smoke.py::test_package_imports
```

## Generate an HTML coverage report

```bash
{{run}} pytest --cov={{packageName}} --cov-report=html
```

Open `htmlcov/index.html` to inspect uncovered lines. Add new tests under
`tests/` and name files `test_*.py`.
