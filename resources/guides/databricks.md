# Databricks

## Choose your starting point

Already have a company repository? Open its local checkout in VS Code and run
Python Project Creator: Configure Databricks. Keep the existing structure unless
you explicitly want demonstration files. This command only prepares files: it does
not adopt the project, install Python or libraries, create compute, or connect to a workspace.

Creating a project? Select Databricks under Project capabilities. Choose either
configuration only or a notebook with Python code and a test. Databricks is optional
and is never selected automatically. You can also use Add Modules for a creator project;
that command follows the usual project environment and package installation choices.

## Understand the files

- databricks.yml
  Names the bundle and its development target, and controls which local files can sync.
  Existing configuration is preserved, including company resources and included YAML files.
- notebooks/databricks_start.ipynb (only when examples were requested)
  A short notebook calling logic from src/. Expected result: Total: 42.
- src/{{packageName}}/databricks_example.py (only with examples)
  Ordinary Python logic. It has no Databricks or Spark dependency.
- tests/test_databricks_example.py (only with examples)
  Two local tests of that logic, without a network connection.

Example files with conflicting content are preserved as a set. You may therefore
have configuration and a guide without receiving new examples. Check the files before running them.
For Configure Databricks, the demonstration namespace is ppc_databricks_example;
for New Project and Add Modules, it is the project's Python package.

## Connect from VS Code

1. Install the official Databricks extension (databricks.databricks).
   It is recommended in .vscode/extensions.json; installation is your choice.
2. Open the same project folder in VS Code. In the Databricks extension, select
   the local bundle folder and the development target. Our generated target is dev;
   an existing company bundle may use another name.
3. Sign in using the authentication method approved by your company. If no host
   was entered in the creator, choose the workspace here. Keep tokens out of files and Git.
4. Select permitted compute in the official extension. An existing cluster may
   need starting; permissions, runtime compatibility and costs belong to your workspace.
5. Review the sync selection before enabling synchronization. Sync sends files
   from this local folder to the extension's workspace folder. It does not create
   a Git commit or push, and remote edits do not automatically return to your checkout.

AWS, Azure and GCP workspaces use the same bundle concepts. Authentication, available
compute and permissions depend on your company. This guide is not evidence that your
specific cloud configuration has been tested.

## Keep control of the Python environment

The creator prepares a local Python project. Databricks compute has its own runtime.
The two Python versions and installed libraries need not be identical; remote code
must use versions supported by the selected runtime.

For missing settings, the creator sets databricks.python.environmentSetup to manual.
This prevents automatic Databricks environment setup from taking ownership of the
creator's environment. Existing settings always win: check this value if your company
already uses automatic setup. Do not let two tools rebuild the same .venv independently.
The Configure Databricks command does not change your interpreter, manager or lockfile.

Databricks Connect is not installed by this capability. If you need local debugging
or notebook execution through Connect, follow the official manual setup for your
selected compute and compatible Python/Connect versions, preferably in a separately
planned environment. Do not add generic pyspark, pyspark-client and databricks-connect
together without checking their compatibility.

## Run the first local test

With example files present, use the Python interpreter selected for your project:

python -m unittest discover -s tests -p test_databricks_example.py

Expected result: two tests and OK. If python points to another environment, use
VS Code's Python: Select Interpreter or your project's usual manager run command.
This example needs only the Python standard library. If pytest is already installed,
you can run the same tests with your usual pytest command.

To run the example notebook locally, select a kernel from this project. A local
kernel requires ipykernel; selecting the separate Jupyter capability in the creator
provides the notebook environment. The Databricks capability itself installs no packages.
Run all cells and check Total: 42. The printed Python executable identifies where it ran.

## Serverless workspace location

New starter bundles use workspace.root_path under your user folder's
python-projects/<bundle>/<target>, rather than the default hidden .bundle directory.
In our Free Edition test, direct source reads failed in both locations; wheel
installation succeeded in the ordinary folder but failed in the hidden bundle path.
This is a tested workaround for that workspace, not a universal platform diagnosis.
Existing company bundles remain unchanged. Review their policy before changing paths.

## Prepare the package for Databricks Serverless

Build your project as a wheel into wheels/ before the first remote run and after
changing src/. Keep exactly one current project wheel there; move older builds out.
Use the command for your project manager:

- uv: uv build --wheel --out-dir wheels
- Poetry: poetry build --format wheel --output wheels
- PDM: pdm build --no-sdist --dest wheels
- Hatch: hatch build -t wheel wheels
- Conda: install the build tool in the project environment, then run
  conda run --prefix .conda python -m build --wheel --outdir wheels

Review and synchronize the built wheel together with the notebook. Newly generated
bundle sync.include explicitly includes wheels/*.whl even if a Git ignore rule skips
build artifacts. In an existing company bundle, review/add that include yourself.
The sample installs the wheel with notebook-scoped %pip on Databricks and imports
the installed package. It uses --no-deps: runtime dependencies must be configured
separately for the selected remote environment. The demonstration uses only stdlib.
Local notebook execution still uses src/. No Databricks Connect is required.

This path was verified on Free Edition Serverless after direct Workspace source
reads intermittently failed with OSError(5). Installing the package avoids importing
.py files through that failing filesystem path. It does not repair the platform's
Workspace file service. Build again and synchronize after each code change.

## Run the notebook on Databricks

Keep notebooks/ and src/ together in the synchronized project. In the official
extension, use its supported remote notebook run action (Run File as Workflow for
an .ipynb, where available), or open the synchronized notebook in the workspace
and attach approved compute. This run can create a job and incur compute charges;
choose it yourself after checking company policy.

Run the cells and check Total: 42, the remote Python executable and Module: pointing
to the installed package in site-packages. The sample searches
upward from the notebook's working directory for src/ and uses it to find the wheel on Databricks or the source import path locally.
If src/ is not found, review the synchronized folder layout and notebook working directory.
For a real application, package and install your code according to company conventions.
Syncing src/ alone does not install its dependencies or configure a production package.

This first example deliberately separates the notebook, Python logic and tests.
It does not prove a Spark connection. To process distributed data, use the Spark session
provided by the Databricks runtime, or configure compatible Databricks Connect separately.

## Review what leaves your computer

For newly generated configuration, sync exclusions cover local environments (.venv
and .conda), editor and creator metadata, caches, .env files, private-key filenames,
local data/, models/, checkpoints/ and build outputs. Source code, notebooks, docs,
tests and dependency definitions remain candidates for synchronization.

Review sync.exclude in databricks.yml for your actual repository, including any
secrets or large artifacts with other names. .gitignore also affects the bundle sync
selection. This is a practical starting policy, not a secret scanner. If data/ contains
required small fixtures, deliberately narrow the exclusion after reviewing them.
The generated .env.* rule also excludes .env.example from sync.
Existing bundle sync policies are preserved; the creator does not add exclusions to them.
.databricks/ is added to .gitignore for local state. No credentials are generated.

## Git and Workspace are separate

For team collaboration, commit and push reviewed source changes through your company's
Git process. A Databricks Git folder can then obtain them through that repository.
The official extension's Workspace sync is a different, local-to-workspace development
path; it does not push directly into an arbitrary existing Git folder.
Keep one authoritative source of changes and avoid editing two copies independently.

## Validate and troubleshoot

If the Databricks CLI is installed and authenticated, run from the bundle root:

    databricks bundle validate -t dev

Use your company's target name instead of dev when appropriate. Validation may contact
the workspace; the creator does not execute this command or deploy anything for you.

Missing Project view: check that the correct local bundle folder has databricks.yml.
Import error: confirm src/ synced alongside notebooks/ and install required libraries
in the environment where the code actually runs.
Local tests pass but remote execution fails: inspect runtime versions, permissions,
compute state and remote dependencies. Local tests do not establish remote compatibility.
A SQL warehouse is a separate SQL access case; this starter does not configure a SQL client.
Production Jobs, Workflow definitions, deployment and CI credentials require a later,
explicitly configured deployment step.

## Official documentation

- [Configure the VS Code extension](https://docs.databricks.com/aws/en/dev-tools/vscode-ext/configure)
- [Azure configuration](https://learn.microsoft.com/en-us/azure/databricks/dev-tools/vscode-ext/configure)
- [GCP configuration](https://docs.databricks.com/gcp/en/dev-tools/vscode-ext/configure)
- [Run files and notebooks](https://docs.databricks.com/aws/en/dev-tools/vscode-ext/run)
- [Bundle configuration](https://docs.databricks.com/aws/en/dev-tools/bundles/settings)
- [Bundle sync rules](https://docs.databricks.com/aws/en/dev-tools/bundles/reference#sync)


## Recent workspace URLs

The workspace prompt remembers up to 20 accepted HTTPS workspace hosts, most recently used first. Select a saved host or type another. The trash button opens the saved URL list; choosing an entry and confirming Delete removes it and returns to the workspace prompt. Credentials, query strings and paths are rejected. This history stores addresses only, never authentication tokens.

## Workspace execution

Selecting **Databricks** creates project files without downloading Python, creating a local environment or installing dependencies. Use the Databricks extension to select workspace compute. Selected libraries are declared in `pyproject.toml`; PPC does not install them into workspace compute. Configure dependencies for your Databricks job or environment separately. The Python compatibility requirement is not a Databricks Runtime selection.

Databricks skips the local Python version and manager step. It does not generate local Python tasks, debugging launch configurations or a `.python-version` pin. Ruff's bundled formatter can still format local source files.

Python notebook code cells default to Python without selecting a local kernel. Explicit SQL, R or Julia languages and saved remote kernel choices are preserved. Reopen an unmodified notebook after updating PPC to apply the language default.

New empty code cells also default to Python in unsaved notebooks. This does not select a local kernel or change explicitly assigned cell languages. Cells containing text are left unchanged by the insertion handler.
