# Using Python Project Creator

## Create a project

In VS Code, run Python Project Creator: New Project. The sequence is:
1. Project location.
2. Project template or preset (Minimal, Data Science, ML, AutoML, Marketing,
   Econometrics or Package).
3. Libraries by application, preselected from the chosen preset.
4. Python manager.
5. Python version (managed Python only).
6. Project manager (skipped for Conda, which owns both manager roles).
7. Project setup, including optional short example generation (off by default).
8. Additional capabilities.
9. Development tooling.
10. Editable project name.

Presets set defaults; the next step always offers the complete package catalog.
See [Libraries by application](libraries.md) for all groups and package descriptions.

The Python manager supplies the interpreter. The project manager owns the
project environment and dependencies. Existing Python accepts a full interpreter
path. Tools in Windows and WSL are independent; SSH/cloud targets are not yet
supported as project locations by the creator. The optional Databricks capability
prepares a local project for remote execution through the official Databricks extension.

## Extend this project

Open the project root and run Python Project Creator: Add Modules to Current
Project. Choose missing modules, then installation or files only. Required modules
are included automatically. Add Modules preserves the recorded Python patch,
existing constraints, manual settings and edited guides. Unchanged generated
guides can receive updated instructions. It does not change the project manager.
Use Change Template and Libraries to select another domain template or customise its direct library requirements.

A compatible PEP 621 project without a manifest can be adopted after consent.
Review detected modules, manager and interpreter before proceeding. Reconcile
conflicting pins instead of removing the manifest to bypass checks.

## Files only

This skips project-package installation, not every environment operation.
The creator may still obtain Python, create the environment and produce a lock.
Hatch defers locking because that operation also installs packages. Conda's
snapshot describes installed packages, not the skipped dependencies.
Use your manager guide when ready to install.

## Tools and consent

Run Python Project Creator: Configure Tool Installation to choose uv-based or
direct installation of missing manager CLIs. Existing tools are reused.
Direct installation of the manager is separate from the backend it uses for
project synchronization. Conda distribution installation is not automated.
Git, Java, Quarto and extension-installation prompts depend on selected features.

## Diagnose a problem

Open View > Output and select Python Project Creator. Inspect the failed command
and target environment. A malformed configuration stops updates. Review any
reported conflicting or unrecovered file before retrying. Do not share logs
containing credentials. Workspace Trust is required to execute commands.

If the interpreter is missing, recreate the environment using its manager guide,
then run Python Project Creator: Use Project Interpreter. A deliberately selected
existing interpreter is preserved unless you request a forced selection.

For adopted projects, retain the existing layout. Template guides describe the
generated layout; adapt example paths to the adopted project when necessary.

## Additional capabilities

GitHub Actions, PySpark Local / Spark Connect Client, REST API, HTTP client and
SMTP are optional modules. Their guides are grouped in capabilities/. Choose
only one Spark variant. REST includes pytest for its generated health test.
CI files require GitHub hosting only when you want to execute them. Spark Connect
requires an existing server; SMTP sends only through an explicit function call.

## Capability selection

Each new project starts with all optional capabilities unchecked, regardless of
the previous selection or template suggestions. The list is grouped into
Notebooks and reports, Data access, Spark processing, APIs and communication,
and Automation. Required module dependencies are still added automatically.

## Existing interpreter version

Existing Python reads the selected interpreter's exact version and skips the
version question. Managed Python asks for a version after Python manager selection and before
project manager selection.
Template compatibility warnings cannot replace an existing interpreter's version.

## Refresh the guides

Run Python Project Creator: Refresh Project Guides from the Command Palette
to receive current instructions without adding a module or installing packages.
It updates recognizable, unedited guides and adds any missing selected guides.
Your manual edits and unknown older versions are preserved. Guides from before
ownership tracking are updated only when they exactly match a shipped baseline.
The command does not change Python, dependencies or application source.

## Work with Databricks

Select Databricks in New Project for configuration and optional notebook/code/tests.
For an existing company checkout, Configure Databricks prepares missing files without
adopting or rebuilding its environment. Existing databricks.yml and edited files are
preserved. In a creator project, Add Modules also offers the capability through the
usual environment pipeline. Read the generated Databricks guide before connecting:
local Python, remote compute, Git and Workspace sync have different roles.

## Customise a template or preset

Step 2 chooses starting selections. Step 3 groups every registered library by
application. Expand a group with its arrow, select/clear the whole group with its
checkbox, or change individual libraries. Statsmodels appears under Statistics
and econometrics; pandas and Polars under Data wrangling. Each library appears
once. ML does not preselect PyCaret; AutoML does. You may combine groups.

Unchecked libraries can still be installed as dependencies of selected libraries.
SQLAlchemy chosen here includes its capability and guide and is not asked twice.
Remaining capabilities start unchecked. Package's build and twine are development
requirements, and can also be chosen with another preset.

Step 7 includes Generate a short template example, unchecked by default. It adds
one small file under examples/, using available selections or a standard-library
fallback. Run it explicitly using your manager's run command; creation does not
execute it or download sample data. Existing example files are never overwritten.

## Change an existing template

Run Python Project Creator: Change Template and Libraries from the project root.
Choose a preset, customise its initial selections in Libraries by application,
optionally request a short example, then confirm
installation or files only. The creator preserves Python, manager, modules,
manual constraints, source files and existing dependencies. This operation adds
selected requirements; unchecking does not uninstall previously installed libraries.
In particular, changing ML to Minimal does not remove ML packages. Remove unwanted
requirements deliberately using your manager after reviewing which code uses them.
The manifest and template guide index follow the new selection. Old guide files
and user examples remain on disk. Incompatible library constraints stop resolution;
the creator does not upgrade the project's Python or remove manual pins to bypass it.


## Back and selecting a whole list

Use the Back arrow to revisit earlier creator inputs. Choices and additional
packages are retained while this wizard is open. Escape cancels the wizard.
Select all / Deselect all toolbar icons act on the whole multi-selection list,
including collapsed groups; when searching, they act on matching entries.
These operations do not clear your manually entered additional package list.

A download timeout notification names the package when known and explains the
network failure. Open Output for details. Increasing UV_HTTP_TIMEOUT can help uv
with slow transfers; a timeout alone does not mean your Python version is wrong.


## Current wizard order

1. Project location
2. Preset (and optional Step 2.1 variant; ML models use multiple selection)
3. Libraries and additional requirements
4. Capabilities
5. Python manager
6. Python version, when needed
7. Project manager, when needed
8. Project setup
9. Development tooling
10. Project name

Data Analysis and Statistics & Econometrics are direct presets. Their libraries
can be customised in Step 3. Variant/model detail rows show Libraries and Capabilities.


## Preset memory

Library choices are remembered independently per preset, only in groups originally suggested by that preset; deselecting an entire suggested group is remembered too. Other groups apply to the current project only. Capabilities, managers, Python version, development tooling and final setup choices are remembered per preset. Names, executable paths and connection credentials are not reused.

Use **+ New preset** in Step 2 to start with an empty named configuration. Confirm **Save preset** to save it under **My presets** and return to Step 2 without creating a project. Select it afterward to create a project. Use the trash button to select a saved user preset for deletion, then confirm **Delete**; cancelling preserves it. The restore button beside a preset clears remembered overrides and restores its original definition. Disable **Remember Last Selection** to stop automatic remembering; your explicitly created presets remain available.



## Current wizard sections

After Step 3 (libraries), Step 4 selects program capabilities, including Quarto reports. Step 5 selects development tooling: Quick/Standard/Strict/Custom; Custom also offers GitHub Actions, pre-commit and distribution build/publish tools. Step 6 chooses Local or Databricks. Local optionally configures Jupyter and Spark in Step 6.1; Databricks uses workspace infrastructure. Python manager/version/project manager follow in Steps 7/8/9; final setup is Step 10.

Quarto remains a reporting capability; its current local execution dependencies are resolved automatically. Older remembered choices are migrated into the new sections. This ordering change does not add remote dependency deployment.


## AI libraries and development tool selection

LangChain, LangGraph and LlamaIndex are Step 3 libraries under LLM application foundations. LLM preset variants preselect their corresponding library; deselecting it also removes its associated integration from the generated selection. AI provider APIs remain capabilities. Visualisation immediately follows Reports in capabilities.

Every Step 5 profile (Quick, Standard, Strict, Custom) now opens the complete tool checklist, including pre-commit, GitHub Actions, build and twine. Profiles provide initial selections; users can edit them without choosing Custom first. An edited selection becomes Custom. Changing profile deliberately resets that checklist to the new profile's defaults. Existing custom selections are migrated.


## Current reporting and development selection

MLflow is selected in Step 4, under **Reports and experiment tracking**, alongside Quarto. It is no longer a Step 3 ML tool. Its full runtime package is added when selected; no local tracking server is started automatically. Visualisation follows reporting; AI providers follows APIs and communication.

Step 5 is now a single development-tool checklist, without Quick/Standard/Strict/Custom preset selection. The first items are Ruff, pytest with coverage, mypy and pre-commit, followed by GitHub Actions and distribution tools. Previously selected tool lists and legacy profile defaults are retained through memory migration.
