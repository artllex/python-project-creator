# Interpreter selection

## Existing Python

Choose Existing Python in the Python manager step. On Windows choose Browse
and select python.exe, or enter its full path. The Python version request must
match that interpreter. The selected project manager still creates a separate
local environment; the supplied interpreter is not used as a package destination.

For the current manual test, use Python 3.11 and the existing Hatch interpreter:

    C:\Users\arkad\AppData\Local\hatch\pythons\3.11\python\python.exe

Choose Project manager PDM, Minimal and Standard, install packages and Git.
Name the project python-project-minimal-existing-pdm. Check that the manifest
records pythonProvider=existing and that .venv uses the same resolved version.
The source interpreter and the project's .venv interpreter should be different paths.

## Conda program selection

Conda executable means conda.exe, not python.exe. Windows offers detected
installations from configured paths, CONDA_EXE, common installation directories
and the extension's isolated test Miniforge when present. Browse locates any
other installation. A Linux path in the selected distribution is entered for WSL.
Cancellation stops selection; a chosen executable is verified before use.

## VS Code interpreter

Generated settings point python.defaultInterpreterPath at the .venv or .conda
directory. This is the documented folder form supported by the Python extension.
For Conda, the selected conda executable is also supplied as python.condaPath.
When a recognized local Windows project starts with a missing/invalid active
interpreter, the creator tries the public Python environment API to select the
project interpreter. A valid manual selection is preserved. WSL relies on its
remote Python extension and generated settings; automatic local API repair is
not applied to a remote interpreter.

For a previously cached choice, run:

    Python Project Creator: Use Project Interpreter

If the Python extension still reports an invalid interpreter, use Python:
Select Interpreter and choose .venv/Scripts/python.exe or .conda/python.exe.
Changing defaultInterpreterPath alone does not reset an already cached selection.
The creator does not edit VS Code's private state databases or disable warnings.

## Validation and remaining check

56 regression tests passed, including file browsing, detected entries, WSL
typed paths, cancellation, generated settings, API repair of a missing selection
and preservation of a valid manual choice. The real VS Code host test passed.
These do not prove the absence of the user's intermittent Python-extension popup;
that requires a fresh project-window check with the user's installed extensions.

Known generated interpreter settings were updated in the six projects under
C:\python creator\tests. Backups are under .runtime-tests/settings-backups in
the extension repository. Other setting values and source files were preserved.

https://code.visualstudio.com/docs/python/settings-reference
https://github.com/microsoft/vscode-python/blob/main/pythonExtensionApi/src/main.ts
