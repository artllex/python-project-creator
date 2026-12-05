# Interpreter selection

## Existing Python

Choose Existing Python in the Python manager step. Type or paste the full path
into the input field and press Enter. On Windows, Browse below the field opens
a file picker. Matching detected installations can also be selected from the list.
For WSL, enter a Linux path belonging to the selected distribution.

Examples of path shapes, not installation locations to copy blindly:

- Windows: C:/Python/python.exe
- WSL: /usr/bin/python3

The requested Python version must match the selected executable. The project
manager creates a separate project environment; it does not install project
libraries into the supplied source interpreter. The manifest records the exact
resolved version and source path. Add Modules retains this pin.

## Conda executable

Conda executable means conda.exe or bin/conda, not python.exe. Windows offers
detected installations from configured paths, CONDA_EXE and common installation
directories. Enter a full path or choose Browse for another installation.
For WSL, enter its Linux executable path. The selected program is verified and
reused within the extension session. For persistent paths use toolPaths in
Extension Settings, keyed by windows.conda or wsl.DISTRO.conda.

Choosing Conda as Python manager also selects it as project manager and skips
the second manager question. Windows and each WSL distribution are independent.

## VS Code interpreter

Generated settings point python.defaultInterpreterPath at .venv or .conda.
Conda's executable is also supplied as python.condaPath. For a recognized local
Windows project with a missing active interpreter, the creator tries the public
Python environment API. An existing manual selection is preserved. If that API
is unavailable, the Output panel reports it rather than claiming success.

Run Python Project Creator: Use Project Interpreter to explicitly select the
project environment. If the Python extension still reports a problem, run
Python: Select Interpreter and select the actual environment executable:

- Windows virtualenv: .venv/Scripts/python.exe
- Windows Conda: .conda/python.exe
- WSL: .venv/bin/python or .conda/bin/python

Check that this executable runs and that its version matches .python-version.
Recreate a missing environment using the selected manager guide. Changing
defaultInterpreterPath alone does not reset a cached active selection.

For WSL, open through Remote WSL and use its Python extension. Local automatic
API repair is not applied to a remote interpreter. SSH and cloud backends are
planned separately and are not currently supported by the creator.

The creator does not edit VS Code's private databases or disable warnings.
Test evidence and remaining GUI checks are in
[the documentation and stability report](../DOCUMENTATION_AND_STABILITY.md).

## References

- [Python settings](https://code.visualstudio.com/docs/python/settings-reference)
- [Python extension API](https://github.com/microsoft/vscode-python/blob/main/pythonExtensionApi/src/main.ts)
