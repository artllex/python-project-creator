# pre-commit

This is a compact quick reference for the configuration generated in this project.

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
