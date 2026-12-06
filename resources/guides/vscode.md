# VS Code

VS Code edits your files, runs a terminal and connects tools to the project.
Open the project folder itself so its .vscode settings apply.
To run a command, use Terminal > New Terminal, not the Python editor.
The terminal prompt should show the folder containing pyproject.toml.

The workspace configuration points VS Code at the project-local `{{environmentFolder}}` and
recommends extensions appropriate for the selected modules.

## Windows and WSL locations

For WSL projects, open the folder through Remote WSL so {{pythonAndManager}} and
extensions run in the intended environment. Windows and WSL tool installations
are independent. If VS Code blocks access to a WSL UNC path, review the
`security.allowedUNCHosts` setting and allow only the WSL host you intend
to use (for example `wsl.localhost`). The creator does not change this
security setting automatically.

## Select the interpreter manually

1. Open the Command Palette.
2. Run `Python: Select Interpreter`.
3. Select the interpreter inside `{{environmentFolder}}`.

Expected locations:

```text
Windows: {{windowsPython}}
WSL/Linux: {{linuxPython}}
```

## Review recommended extensions

Open the Extensions view and search for `@recommended`. Recommendations are
stored in `.vscode/extensions.json`.

## Recreate a missing environment

```bash
{{install}}
```

Then reload the VS Code window if the interpreter is not detected immediately.

## Interpreter assignment at startup

On Windows, the creator assigns the project interpreter through the active Python
environment API after trust is granted. It avoids an early defaultInterpreterPath
setting that can trigger an invalid-interpreter notification before discovery
finishes. Use Python Project Creator: Use Project Interpreter to explicitly return
to the project environment after choosing a different interpreter. A project
opened without the creator may require Python: Select Interpreter once.

## Tool command not found

The creator can use a full executable path even when typing pdm, poetry,
hatch or conda in your terminal does not work. Direct tool installation does
not change the global PATH. Do not install a second copy into your project.

Open View > Output, select Python Project Creator and find the executable
used for that manager. Also review pythonProjectCreator.toolPaths in Settings.
For a full path containing spaces, invoke it as follows, replacing the path
with the actual manager executable from your own target environment:

PowerShell:

& "C:\full path\pdm.exe" --version
& "C:\full path\pdm.exe" run python --version

WSL/bash:

"/full path/pdm" --version
"/full path/pdm" run python --version

Replace the leading manager name in this project's guide with that invocation;
keep its remaining arguments. Windows and WSL paths are not interchangeable.
Alternatively configure your own PATH according to your organization's policy,
then open a new terminal. The creator does not make that global change.

## Trust and first use

Only trust a folder whose code and configuration you intend to run. After
trust is granted, wait for interpreter discovery. Run Python Project Creator:
Use Project Interpreter to explicitly return to this project's environment.
If a warning persists, inspect both Python and Python Environments in Output
and check the executable with the manager's python --version command.
Do not share logs containing secrets.

## Learn more

https://code.visualstudio.com/docs/python/environments
