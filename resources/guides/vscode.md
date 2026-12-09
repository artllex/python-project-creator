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

Use the arrow on **On save** to expand or collapse its two options. The group
checkbox toggles both together. Collapsing keeps your individual choices.
Separators distinguish project actions, saving and development tools.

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


### JSON arrays on one line

Generated editor settings enable `json.format.keepLines`. The built-in JSON
formatter preserves your existing line breaks, including short arrays written
as `[10, 20, 12]`. To collapse an already multiline array, put it on one line
manually and save. This setting preserves line layout for the whole JSON/JSONC
document; it does not automatically choose compact layouts based on line length.
Set it to false if you prefer the formatter to expand the document consistently.


### Python saving without Ruff

When Ruff is not selected, new projects explicitly disable Python format-on-save
and automatic fix/import actions, overriding inherited user save settings. The
full formatting package still applies to other configured languages. Manual
Format Document can still use a formatter installed in your VS Code profile.
Selecting Format/Fix does not automatically add the Ruff capability.


### Disabled options and inherited user settings

For projects with Editor setup, disabled features have explicit project values:
format-on-save is false for unselected document/web groups and for Quarto without
its capability; basic type checking is off when that saved option is false.
With Fix off, generic Python fix/import save actions are also disabled so a user
profile cannot restore them through a broader action name.

Notebook saving has separate VS Code settings. Automatic notebook formatting
requires Jupyter, Ruff and Format on save; automatic Ruff notebook fixes require
Jupyter, Ruff and Fix on save. Unsupported per-cell source actions are disabled;
notebook-prefixed actions apply fixes across cells. This does not execute cells.
Notebook formatting/fixes require their own manual acceptance test.

Test Explorer selects pytest only when pytest is a project module and disables
unittest discovery (the creator has no unittest capability). Disabling type
checking does not disable IntelliSense or all Pylance diagnostics. Disabling
debugging/tasks does not disable VS Code's built-in Run/Debug/Task menus or remove
your global tasks; it only skips generating the creator configurations.

Existing projects keep explicit settings, including manually edited false values.
Adding modules does not overwrite these choices: if you intentionally re-enable
an editor feature, also review its saved workspace setting. Older manifests
without Editor setup retain their legacy behaviour. Global user settings and
unrelated extensions are never edited by the creator.


## Choose individual VS Code tasks

In **Project setup**, use the arrow beside **VS Code tasks**. All task choices
start checked. Uncheck individual tasks to omit them; the group checkbox selects
or clears all tasks. Collapsing the list keeps individual choices. Descriptions
explain which tools each task requires and whether it changes files.

Step 6 precedes module selection: the list is a catalog of possible tasks.
Generation later keeps only selected tasks compatible with your final modules,
manager and template. For example, without mypy there is no Type checks task.
The selected IDs are recorded in the creator manifest. Older manifests without
individual IDs retain the original all-compatible-tasks behaviour.

{{editorTaskTable}}

**Check all** includes only selected, available lint, formatting-check, pytest and
mypy tasks. It never silently restores an unchecked check, never formats files,
and is omitted if none of those checks are selected. **Install dependencies**
for Hatch/Conda includes Synchronize dependencies and Install project package;
selecting it selects those prerequisites. Unchecking a prerequisite also removes
the aggregate. These tasks run only when you explicitly invoke them: selecting
one here does not execute it during file generation.

Use **Terminal > Run Task**, choose a `PPC:` name and read its terminal output.
Red output or a nonzero exit code means that task needs attention. Install tools
first if setup used files-only mode. For uv create/update the lockfile before
locked synchronization. For paths moved to another computer, review the saved
manager executable and environment paths.

## Debugger first exercise

Select **Python debugging** in Project setup. Open a Python file, click beside a
line number to set a breakpoint, then choose **PPC: Python current file** in Run
and Debug and press F5. Inspect Variables while paused, use F10 to step over or
F11 to enter a function, and F5 to continue. Shift+F5 stops debugging. The debugger
runs project code, so review the file and select the intended project interpreter.
For WSL use a Remote WSL window. This configuration does not debug Databricks
compute. Unchecking debugging skips launch.json without disabling VS Code itself.


## Tasks explained with first examples

A task is a saved command, not another Python tool. Selecting it in Project setup
adds it to tasks.json; it does not run it. **Install packages now** is a separate
creation-time action. Start a task from Terminal > Run Task and choose its PPC name.
You can inspect its exact command in .vscode/tasks.json. Commands below are terminal
alternatives; replace a manager name with its full executable path if needed.

### Synchronize dependencies

Use this after cloning a project or after its declared dependencies change. It
asks your manager to install/synchronize libraries in the project environment.
For example, after a teammate adds a dependency and updates the lockfile, run
**PPC: Synchronize dependencies** before using the new code. This changes installed
packages. uv uses locked synchronization: if the lock is missing/stale, create or
update it deliberately with `uv lock`, review it, then retry. Other managers use
their own installation/synchronization commands; not all have identical lock rules.

### Install project package

Hatch/Conda only. This installs your own code from src/ in editable mode, without
installing its dependencies. For example, after creating
`src/{{packageName}}/calculations.py`, imports such as
`from {{packageName}}.calculations import total` can find your package. Subsequent
edits to that source are visible without reinstalling. The environment and its
packages must exist first; this task does not replace dependency synchronization.

### Install dependencies

Hatch/Conda only. This is a sequence of **Synchronize dependencies**, followed by
**Install project package**. Use it when preparing the complete development
environment after cloning. It changes the environment and installs your package,
but does not publish or upload it. Selecting this aggregate includes both tasks
it needs; removing either prerequisite removes the aggregate selection.

### Ruff lint

Requires Ruff. This reports lint problems without applying fixes. For example,
`import os` without any use of os can produce an unused-import diagnostic. Run
**PPC: Ruff lint** before committing. Its terminal equivalent is:

```bash
{{run}} ruff check .
```

A failure means review the reported file/line and rule. It is not necessarily a
failure to start Ruff. This check is separate from tests and formatting.

### Check formatting

Requires Ruff. This answers whether files already follow the project's formatting
rules, without rewriting them. For example, `values=[10,20,12]` needs formatting.
The task reports the files that would change and can return a nonzero exit code.
Use it in a final review or CI. Terminal alternative:

```bash
{{run}} ruff format --check .
```

### Format

Requires Ruff. This actually rewrites supported files to standardize spacing,
indentation and line breaks. For example, `values=[10,20,12]` becomes
`values = [10, 20, 12]`. Review the changes in Git. It does not mean all lint
problems are repaired, and it runs on request even if Format on save is off.
Terminal alternative:

```bash
{{run}} ruff format .
```

### Tests

Requires pytest. Tests verify behaviour you explicitly describe. As a first
exercise, create `src/{{packageName}}/calculations.py`:

```python
def total(values: list[int]) -> int:
    return sum(values)
```

Create `tests/test_calculations.py`:

```python
from {{packageName}}.calculations import total


def test_total():
    assert total([10, 20, 12]) == 42
```

Run **PPC: Tests**, or:

```bash
{{run}} pytest
```

Expect the new test to pass. Change the expected value to 43 to see a genuine
failed test, then restore 42. A passing smoke test alone does not verify your own
logic. Coverage measures code reached by tests, not whether the program is correct.

### Type checks

Requires mypy. It analyzes the project's package without running your program.
For example, calling a function declared as `double(value: int) -> int` with
`double("21")` is a type mismatch. Run **PPC: Type checks** to see it, then fix
the argument to `double(21)`. Terminal alternative:

```bash
{{run}} mypy src/{{packageName}}
```

Type checks complement tests; they do not prove calculations are correct. Pylance
basic in the editor is separate from this mypy task.

### Build package

Package template only. Use this to prepare your code for installation elsewhere.
It runs Python's build tool and writes distribution artifacts under dist/, normally
a wheel (.whl) and a source distribution (.tar.gz). Terminal alternative:

```bash
{{run}} python -m build
```

Inspect dist/ after the task completes. Building may install build requirements
in an isolated build environment. It does not publish to PyPI or deploy anything.

### Check all

This runs selected available lint, formatting-check, pytest and mypy tasks in
sequence. For example, selecting Ruff lint, Tests and Check all, but unchecking
Check formatting, makes Check all run lint and tests only. A failed prerequisite
stops the aggregate. Fix the issue and run it again.

It never synchronizes dependencies, rewrites formatting or builds a package.
It is omitted if none of its checks are selected. Use it as your final pre-commit
check; select the individual task when investigating one specific failure.

### Tasks, saving and debugging are different

- Save actions run on Ctrl+S according to Format/Fix choices.
- Tasks run commands when you explicitly choose them; they can process many files.
- Debugging runs a Python file and lets you pause to inspect execution.

For a concrete debugging exercise, open calculations.py from the test above and
add `print(total([10, 20, 12]))` below the function. Put a breakpoint on its return
line, select PPC: Python current file and press F5. Expect a pause with values
containing 10, 20 and 12; press F5 again to see 42. The first debugger exercise
above explains stepping and stopping. Neither tasks nor debugging execute merely
because you selected their configurations in the creator.


## Formatting code inside Markdown and Quarto

PPC can format code fences by their language when **Python Project Creator** is
selected in **Format Document With... > Configure Default Formatter** for a
Markdown or Quarto document. New projects with document formatting enabled
already select it. Ctrl+S uses it when Format on save is enabled; Shift+Alt+F
runs formatting manually even when automatic formatting is off.

The extension must remain installed and the folder must be a trusted PPC project.
This feature does not format notebook cells: those use the separate notebook
settings described in the Jupyter guide.

Try this in a Markdown document inside the project:

````markdown
# Formatting test

```python
print(42    )
```

```js
const example={name:"Ada",values:[10,20,12]};
```
````

Save the file. The Python line should become `print(42)`, and JavaScript should
receive spaces according to the project's Prettier settings. Python requires
Ruff in the project environment and Ruff selected as project tooling. If Ruff
was unchecked, Python blocks remain unchanged.

| Block label | Formatting tool | Requirements |
| --- | --- | --- |
| python, py | Ruff | Ruff in the project's Python environment |
| r, R | styler | Rscript on PATH and styler installed for that R runtime |
| julia, jl | JuliaFormatter | Julia on PATH and JuliaFormatter available to the active Julia project |
| sql | SQLFluff | sqlfluff installed in the project's Python environment; configure a SQL dialect |
| js/javascript, ts/typescript, jsx, tsx | Prettier bundled with PPC | No additional language runtime required |
| json/jsonc, yaml/yml, html, css/scss | Prettier bundled with PPC | No additional language runtime required |

PPC does not install these optional R/Julia/SQL tools or execute code from the
blocks. Installing an editor extension alone does not install their runtimes.
SQLAlchemy alone does not provide SQLFluff. A database server or driver is not
required for SQL formatting. SQLFluff needs a dialect in a project `.sqlfluff`
file, for example:

```ini
[sqlfluff]
dialect = ansi
```

If you choose to add SQLFluff, install the `sqlfluff` Python package using your
project manager, then update and commit the relevant dependency and lock files.
For R, install the R package `styler`; for Julia, add `JuliaFormatter` to your
Julia project. These are optional choices; PPC leaves missing-tool blocks alone.
If the executable is not on PATH, configure
`pythonProjectCreator.embeddedFormatting.rExecutable` or
`pythonProjectCreator.embeddedFormatting.juliaExecutable` with its full path.

Python uses the project Ruff configuration. Prettier reads the project's
Prettier configuration and EditorConfig; block-specific extension overrides
are resolved using a virtual filename alongside the source document. SQLFluff
loads project configuration using the document directory; its raw templater
keeps this operation from evaluating Jinja or dbt template code. Julia reads the
nearest `.JuliaFormatter.toml` (common styles and formatter options). R uses
styler's default style with `--vanilla`; it does not run `.Rprofile`.

Markdown text layout is formatted as well. In Quarto, PPC formats fenced code
while preserving prose, YAML frontmatter and fence attributes. Spacing in `#|`
cell options is normalized as YAML, with their values, nesting and literal-text
spaces preserved. Invalid option YAML is left unchanged.
It supports executable fences such as `{python}` or `{r}`. It does not render
the document or run the cells. Quarto prose formatting is outside this feature.

Formatting returns one document edit so it can be undone as one operation.
Unsupported languages, unclosed fences and ambiguous container indentation are
left alone. Invalid snippets are preserved and do not prevent later valid
snippets from being formatted. This is formatting only: Fix on save does not
remove imports from embedded examples, which may intentionally be incomplete.

For missing tools or formatting errors, open **View > Output > Python Project
Creator**. There is no repeated popup for each block. Limits are 200,000
characters, 64 mapped fences, four seconds per external tool invocation and
12 seconds for the document. Cold R/Julia startup may exceed that limit; warm
up the formatter manually and retry. Cancellation or an edit made while
formatting is running discards the pending result. No helper files are written
into the project.

To disable this feature, set `pythonProjectCreator.embeddedFormatting.enabled`
to `false`. To continue formatting Markdown prose with Prettier alone, also
select **Prettier** as that language's default formatter. A manually selected
formatter in an existing project is preserved by PPC's normal update rules.


### Formatting responsiveness

PPC processes up to three independent blocks concurrently, then applies their
results as one document edit. Unchanged successful blocks are cached in memory
for up to 30 seconds, including their already formatted form. Editing one block
normally reruns only that block's formatter. Missing tools and failed snippets
are not cached. Closing VS Code clears this cache; no source is cached on disk.

Project configuration changes invalidate cached results. Changes to externally
installed formatter libraries may require expiry of the 30-second cache or a
window reload. Set `pythonProjectCreator.embeddedFormatting.cache` to `false`
while diagnosing such changes. A first format, a changed Julia/R/SQL block or
a save after cache expiry can still take time because those runtimes must start.
