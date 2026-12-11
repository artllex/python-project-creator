# Minimal

Start with src/{{packageName}}. The package starts with an empty __init__.py;
the creator does not generate an application entry point.

Open Terminal > New Terminal at the project root containing pyproject.toml.
Install dependencies using your manager guide before running examples.

## First program

Create src/hello.py:

```python
print("Hello from this project")
```

Run from the project directory:

{{run}} python src/hello.py

After installing the project, check its package:

{{run}} python -c "import {{packageName}}; print({{packageName}}.__name__)"

## Add functionality

The Minimal preset starts without runtime dependencies. You can select packages
from any application group in the next step. Add further libraries with your selected
manager or run Python Project Creator: Add Modules to Current Project.
See ../project/creator.md and your manager guide before changing dependencies.

Expected result of the first program: Hello from this project.
If the package import fails, finish project installation using the manager guide.
