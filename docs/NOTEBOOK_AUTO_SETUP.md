# Project notebook setup

Trusted PPC projects with the Jupyter capability automatically assign unassigned
local Python notebooks to the resolved project environment. Plain Text code cells
become Python. A new project also receives `notebooks/start.ipynb` with Python
metadata. Existing user notebooks are not overwritten.

The extension resolves the real executable using the Python extension API and
checks that it exactly matches the project environment. It uses Jupyter's
compatibility `openNotebook` export for selection. This export is capability
checked because it is not part of the current documented public API. If it is
unavailable, the output channel explains how to select the kernel manually.
It never uses Jupyter's restricted kernel service API and does not execute cells.

Explicit custom kernels, non-Python notebooks, Databricks projects and untrusted
workspaces are preserved. Set `pythonProjectCreator.notebookAutoSetup` to `false`
to opt out. Once successfully assigned, the notebook is not repeatedly rebound.
The project environment must exist and contain ipykernel.

## Verification

A real isolated VS Code host with Jupyter 2025.9.1 selected the fixture project's
Python 3.11.15 `.venv/Scripts/python.exe` and changed its Plain Text cell to Python.
The test uses `tests/notebookHost.js`; its fixture is
`.runtime-tests/notebook-auto-project/test.ipynb` and requires an installed
ipykernel in that fixture environment. The result is recorded in
`.runtime-tests/notebook-auto-result.json`.

Native Windows was verified. Remote WSL automatic kernel selection has not been
verified; Windows UI access to a WSL UNC folder does not attempt Linux selection.
Manual acceptance in the user's notebook test project passed: automatic project
kernel, Python cell language, format/fix on save and Run All (42 and 4.0).

## Undo/save coordination

Automatic setup does not subscribe to notebook edits or undo events. Dirty
notebooks are left alone, and document versions are checked after asynchronous
reads and before selecting the kernel. Notebook save settings enable only the
Ruff-specific whole-notebook actions; generic notebook parent actions are set to
`never` to avoid requesting the same fixes twice. Cell-level `source.*` keys are removed entirely because Ruff warns
about their presence even when disabled.

Regression tests cover edits during manifest loading and dirty notebooks.
Manual reopen/save/undo and execution passed in the user's Windows profile.
The user also confirmed that Ruff and SQLFluff activation warnings did not return.

Ruff validates notebook action names even when their value is `never`.
Do not put `source.fixAll`, `source.organizeImports` or their `.ruff` variants
in `notebook.codeActionsOnSave`. Only `notebook.source.*` keys belong there.
This supersedes the earlier attempt to suppress cell actions using `never`.
