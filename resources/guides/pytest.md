# pytest and coverage

Tests are small programs that check expected behavior. pytest discovers and
runs them. Coverage reports which code lines those tests executed; a high
percentage alone does not establish correctness.
Open Terminal > New Terminal at the root containing pyproject.toml.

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

## Write your first test

Create tests/test_example.py:

```python
def test_addition() -> None:
    assert 2 + 2 == 4
```

Run the all-tests command above. Expected result: a passed test count and no
failed tests. Change the expected value to 5 to see a failure, then restore 4.
Real tests should call your application code and check its results.
The generated smoke test checks only that the package imports successfully.

## If something fails

FAILED identifies a test to inspect. Read the comparison and traceback above
the summary. No tests ran usually means a wrong working directory or a filename
that does not start with test_. Import errors may mean dependencies or the
editable project are not installed; finish setup using your manager guide.

## Learn more

https://docs.pytest.org/en/stable/getting-started.html
