# VS Code

This is a compact quick reference for the configuration generated in this project.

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
