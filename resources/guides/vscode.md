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


## Editor setup when creating a project

Project setup groups project actions, saving and development features on one
checklist. Every selectable item starts checked for each new project; uncheck
anything you do not need. Capability selection in the next step stays unchecked.

- **Format on save** formats all configured languages on Ctrl+S: Python with
  Ruff when selected; Markdown/YAML and web languages with Prettier; JSON/JSONC
  with the built-in formatter; TOML with Even Better TOML; Quarto when selected.
- **Fix on save** independently applies Ruff fixes and organizes Python imports
  on explicit save when Ruff is selected. Fixes can remove unused imports.
- **VS Code tasks** provides Terminal > Run Task commands.
- **Python debugging** provides F5 and breakpoints.

Format without fixes, fixes without formatting, both, or neither are supported.
Basic Pylance analysis of open Python files is configured independently of the
save switches. The formatter recommendations remain available for manual use
when automatic formatting is disabled. Neither switch executes document code.

These choices are recorded in `.python-project-creator.json` and preserved when
adding modules. Older projects keep their existing behaviour. Existing manual
settings take precedence when adding modules; the creator does not overwrite them.

### Try saving a file

1. Confirm the file's language in the bottom-right of VS Code.
2. Open Extensions and search `@recommended`; install and enable the formatter.
3. Edit the file, then press Ctrl+S. Saving an unchanged document may do nothing.
4. If necessary use **Format Document With...** and select the configured formatter.
5. For Python, compare the result with Ruff in the terminal. The project's Ruff
   rules and line length remain in `pyproject.toml`.

Markdown formatting does not imply Python/SQL/R code fences will be formatted by
those languages' tools. Full language-aware embedded formatting is a separate
planned feature (MS-15). Quarto cell formatting and Jupyter notebook formatting
must also be checked separately. Saving never executes notebook or report code.
SQLAlchemy alone does not select an SQL dialect or install SQLFluff. R and Julia
are not installed by Editor setup.

### Recommended extensions and installation

In Project setup, check **Install missing extensions** to install this project's recommendations
without a second confirmation from the creator, or leave it unchecked to
keep recommendations for later. The latter still creates `extensions.json`.
An extension being installed does not prove that it is enabled or its runtime is
available. Quarto CLI and Python packages are separate dependencies. On failure,
project files remain available; review Output > Python Project Creator, then
retry from Extensions (`@recommended`). For WSL, check **Installed in WSL** in the
Extensions view and use Remote WSL. Windows and WSL installs are independent.

### Run tasks and debug

Use **Terminal > Run Task**, then select a `PPC:` task. **Check all** runs the
selected checks in sequence. **Format** changes files; **Check formatting** only
reports differences. Tasks execute the project environment's Python directly,
so an activated terminal is not required. Tools must have been installed first.
Synchronize dependencies uses the selected manager; with Hatch/Conda, use the
aggregate **Install dependencies** task to also install the project package.
A files-only uv project may have no lock yet: create it with `uv lock` before
using the locked synchronization task.

For debugging, open a `.py` file, set a breakpoint, select **PPC: Python current
file** in Run and Debug, then press F5. Select the project interpreter first.
This launch configuration is local Python debugging, not Databricks remote
execution. For WSL, debug in a Remote WSL window. Debugging in a Windows UNC
window does not automatically move execution into WSL.

Tasks and launch configurations are added without replacing manual entries.
Generated entries can be refreshed only while their recorded content remains
unchanged. If a `PPC:` name conflicts with a manual entry, the update stops before
changing project configuration. Rename that entry or reconcile it manually, then retry.
The dependency synchronization task can contain the manager executable selected
on this machine. Review it after moving the project to another machine.

Personal themes, fonts, credentials, connection profiles, approval policies and
unrelated language runtimes belong in user settings. Generated `settings.json`
is JSONC: section comments are intentional and supported by VS Code.
