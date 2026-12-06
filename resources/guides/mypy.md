# mypy

mypy compares Python type annotations with how values are used. It checks
code without running it, and complements tests rather than replacing them.
Open Terminal > New Terminal at the project root before running the command.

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

## First type check

The package check above should print Success: no issues found when it passes.
To try an error, create src/{{packageName}}/type_demo.py:

```python
def double(value: int) -> int:
    return value * 2


result = double("two")
```

Run the package check again. Expected result: an incompatible argument type
error pointing to double("two"). Change the call to double(2) and rerun.
module.py in the one-file command is an example name: replace it with an
existing file. The creator's configuration permits missing third-party types,
so success does not mean every external library was fully checked.

## If something fails

Read the path, line and error code before adding an ignore. For missing types,
check whether the library has its own annotations or a maintained stub package.
The creator includes conditional stubs for selected libraries such as pandas.

## Learn more

https://mypy.readthedocs.io/en/stable/getting_started.html
