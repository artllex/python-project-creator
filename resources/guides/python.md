# Python

Python executes your code. The Python manager supplies an interpreter; the
project manager installs libraries into this project's environment.

Python manager: {{pythonProviderLabel}}.
{{selectedInterpreter}}Requested version: {{pythonVersion}}. The exact resolved patch is stored
in .python-version and .python-project-creator.json.

## First check

Open Terminal > New Terminal in VS Code at the root containing pyproject.toml.
Run the project-environment check:

{{run}} python --version
{{run}} python -c "import sys; print(sys.executable)"

Expected result: the recorded Python patch and an executable inside
{{environmentFolder}}. The provider's installation and the project environment
can have different paths: the latter is where project libraries are installed.

## Inspect the provider

{{pythonInspect}}

If the manager command is not recognized, see
[Tool command not found](../project/vscode.md#tool-command-not-found).

## Keep the pin

A minor request resolves to the latest stable CPython patch offered by the
selected provider. Available patches can differ between providers. An exact
request must match exactly; the creator checks the executable and version.
Add Modules reuses the recorded interpreter and does not upgrade the patch.
Changing .python-version alone does not recreate or switch an existing environment.

{{pythonProviderNote}}
## If something fails

For a missing project interpreter, finish setup using your manager guide.
For the wrong editor interpreter, run Python Project Creator: Use Project
Interpreter; see the VS Code guide. Existing Python reads the chosen executable's
version and skips the version question; it does not install a different Python.

## Learn more

https://docs.python.org/3/tutorial/
