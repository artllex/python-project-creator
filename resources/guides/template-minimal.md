# Minimal

Start with src/{{packageName}}. The package starts with an empty __init__.py;
the creator does not generate an application entry point.

## First program

Create src/hello.py:

print("Hello from this project")

Run from the project directory:

{{run}} python src/hello.py

After installing the project, check its package:

{{run}} python -c "import {{packageName}}; print({{packageName}}.__name__)"

## Add functionality

Minimal declares no runtime dependencies. Add a library with your selected
manager or run Python Project Creator: Add Modules to Current Project.
See ../project/creator.md and your manager guide before changing dependencies.
