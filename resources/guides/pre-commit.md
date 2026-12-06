# pre-commit

pre-commit runs checks before Git creates a commit. This project uses it to
run Ruff lint and formatting automatically. It needs Git and installed project
tools; installing the hook is separate from creating its YAML configuration.
Open Terminal > New Terminal at the project root.

Hook definitions are stored in `.pre-commit-config.yaml`. The generated hooks
run Ruff checks and formatting before a commit is created. New hooks invoke
the project-local Python (or native Ruff in Conda), so the manager CLI need not be on Git's PATH.
The relative interpreter path matches the selected Windows or WSL environment.
Existing hand-written hook configurations are preserved.

## Install the hook in an existing Git repository

```bash
{{run}} pre-commit install
```

## Run hooks against all files

```bash
{{run}} pre-commit run --all-files
```

## Clean hook caches or remove the installed hook

```bash
{{run}} pre-commit clean
{{run}} pre-commit uninstall
```

A failed hook can modify files. Review the changes, stage them again and rerun
the commit.

## Read the result

The install command should report that a hook was installed in .git/hooks.
The all-files command prints Passed, Failed or Skipped for each check.
If formatting changes a file, review it, run git add for the intended changes
and retry your commit. Skipped can mean there are no matching Python files.
Tests and mypy are not added as hooks by this starter.

If Git is missing or the folder is not a repository, initialize Git only when
you want version control. If tools were skipped during creation, install them
using your manager guide before installing or running the hook.

## Learn more

https://pre-commit.com/#usage
