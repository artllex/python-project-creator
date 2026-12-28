# Using Python Project Creator

## Create a project

Run **Python Project Creator: New Project** from Ctrl+Shift+P in a trusted VS Code window.

1. Choose the parent folder.
2. Select a preset; some presets offer an intermediate variant choice.
3. Edit libraries by application. Expand groups or search hidden libraries.
4. Choose program capabilities: reporting, visualisation, data access and APIs.
5. Choose the execution environment: Existing, Local, Spark or Databricks.
6. For Local/Spark, enter the Python version and choose its provider.
7. For Existing/Local/Spark, choose a separate library manager.
8. Choose development tools and project actions, then enter the project name.

Existing Python reads the selected interpreter's version and skips the Python-provider step.
Databricks skips both local manager steps; its setup step is therefore numbered 6.
Local/Spark use setup step 8. Conda supplies Python and libraries together.
Windows and WSL tool installations are separate. PPC does not create remote Spark servers.

The Python provider supplies the interpreter. The library manager owns the project
virtual environment, lock and dependencies. For example, uv can supply Python while
Poetry manages libraries. Select a single manager in each list; choosing another
replaces the previous choice. Use Back to review earlier choices without starting over.

## Presets, libraries and memory

Presets set initial choices; Step 3 remains editable. Group summaries show selected
libraries and counts. Use the group arrow to expand or collapse and the group checkbox
to select its members. Search finds libraries in collapsed groups. Toolbar buttons
select or clear the relevant list.

The + button accepts additional requirements; the folder button imports a package
list for review. Review imported requirements before allowing installation.

Factory presets remember library choices only in groups the preset originally
suggested. Other groups can be used for this project without changing those defaults.
Later configuration steps remember accepted choices per preset. Names, executable
paths and credentials are not reused as generic preset preferences.

Use **New preset** in Step 2 and **Save preset** to save without creating a project.
User presets appear under **My presets**. The trash button opens a deletion list
and asks for confirmation. Disable Remember Last Selection to stop automatic
remembering; explicitly saved presets remain available.

## Development and project setup

Choose Git, code-quality tools, save actions, automation, package distribution,
installation/opening and editor features. Each expanded list has its own choices.
Examples are short and off by default. GitHub Actions requires Git. Ruff fixes require
Ruff. Format on save and Fix on save can be enabled independently.

VS Code tasks run selected local checks from Terminal > Run Task. Python debugging
adds a launch configuration for the current Python file. These features need a local
runtime and are omitted for workspace-only Databricks projects.

The generated project includes practical guides. Use your selected manager's guide
to install dependencies, run tests and start development. Missing tools require consent.

## Files only and remote execution

For local projects, skipping package installation can still create an environment
and lockfile. Hatch and Conda have manager-specific behaviour; see their guides.

Databricks creates workspace/bundle files without downloading local Python or
installing project libraries. Connect with the official Databricks extension and
select workspace compute. Dependencies declared in pyproject.toml are not automatically
installed into that compute. See the Databricks guide for limitations and packaging.
Recent workspace URLs can be selected or deleted; URLs containing credentials are rejected.

Spark creates a Python client requiring SPARK_REMOTE and a compatible Spark Connect
server. It does not configure Databricks authentication or start a server.

## Extend this project

Run **Add Modules to Current Project** to add missing capabilities and tooling.
Required modules are included automatically. Existing dependencies and manually
edited settings/guides are preserved. Updates are additive: unchecking a library
is not an uninstall request. The recorded Python patch and project manager are retained.

Use **Change Template and Libraries** to change the library selection of an existing
project. A compatible PEP 621 project without a PPC manifest can be adopted after consent.
Reconcile conflicting pins instead of deleting the manifest to bypass checks.

Run **Refresh Project Guides** to update unchanged generated guides without installing
packages. Edited or unknown older versions are preserved and reported.

## Notebook and formatting behaviour

Unassigned Python code cells default to Python, including new empty cells in unsaved
notebooks. Explicit SQL/R/Julia and remote kernel selections are preserved. PPC does
not execute cells during formatting. Local kernel auto-selection depends on the
installed Jupyter extension; select manually if its compatibility API is unavailable.

Markdown and Quarto fenced code is formatted through its language formatter, without
executing it. External formatters and language tools must be available as described
in the editor and embedded-formatting guides.

## Creation confirmation

When opening the new project in another window, PPC queues a short-lived, folder-specific
creation summary. That window displays it on focus; it expires after ten minutes and
is consumed once. The original window retains the message in Output > Python Project Creator.

## Diagnose a problem

Inspect **Output > Python Project Creator** for the failing command and target.
Transient uv network failures are retried; authentication, certificate and dependency
conflict errors need separate correction. Never share unredacted credentials in logs.
Malformed configuration or detected conflicts stop updates instead of overwriting files.

Use **Configure Tool Installation** to choose uv-based or direct installation of
missing manager CLIs. Existing tools are reused; Conda distribution installation is
not automated. Recreate a missing local environment using its manager guide, then
run **Use Project Interpreter**. A deliberate interpreter selection is preserved.
