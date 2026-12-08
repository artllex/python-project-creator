# User guide

The extension creates and extends Python projects for Windows and WSL.
Use a trusted VS Code window. Node.js and npm are needed only to develop
the extension, not to work with the generated Python project.

## New project

Run Python Project Creator: New Project from the Command Palette.

1. Project location — choose the parent folder on Windows or in WSL.
2. Project template — choose Minimal, Data Science, Machine Learning,
   Bayesian Marketing or Package.
3. Python manager — choose Existing Python or a manager that supplies Python.
4. Python version — asked only for managed Python. A minor line selects the
   latest available patch; an exact version remains pinned. Existing Python
   reads its exact version from the selected executable without asking for it.
5. Project manager — choose the dependency/environment manager. Conda supplies
   both roles and skips this separate question.
6. Project setup — select Git initialisation, package installation and opening
   in a new VS Code window.
7. Project capabilities — choose notebooks, reports, database access, CI,
   Spark, a REST service, an HTTP client or SMTP email as needed.
8. Development tooling — choose Quick, Standard, Strict or Custom.
9. Project name — accept or edit the suggestion, such as
   python-project-minimal-01 or python-project-data-science-01.

Custom opens an individual tool selection. pre-commit can prompt for Git if
it was not selected. Template compatibility warnings may also appear.

Suggested names use the next number above existing matching names in the
chosen folder. Existing projects are never overwritten.

## Templates

Minimal has no runtime dependencies. Data Science includes pandas, NumPy,
SciPy, PyArrow, OpenPyXL, Matplotlib, seaborn, Plotly and statsmodels, with
data/raw, data/interim and data/processed directories.

Machine Learning extends Data Science with scikit-learn, XGBoost, LightGBM,
CatBoost, Optuna, SHAP and PyCaret. Bayesian Marketing extends Data Science
with PyMC-Marketing, PyMC and ArviZ. Package adds build and twine as development
dependencies for a reusable library.

Data Science, Machine Learning and Bayesian Marketing suggest
Jupyter, Quarto and SQLAlchemy; select them explicitly if needed. Templates may recommend
different Python versions for compatibility.

## Modules and profiles

- Jupyter adds jupyterlab, ipykernel and notebooks/.
- Quarto requires Jupyter and adds _quarto.yml and reports/index.qmd.
- SQLAlchemy adds the database toolkit without a database-specific driver.
- Ruff adds linting, import sorting and formatting.
- pytest adds pytest-cov, a smoke test and tests/.
- mypy adds static type checks, with Pandas stubs when applicable.
- pre-commit requires Ruff. Installing its Git hook requires Git and installed
  packages; otherwise the configuration is created for later use.

The new MS-02 capabilities work in New Project and Add Modules:

- GitHub Actions creates .github/workflows/ci.yml, without requiring a remote.
  Ruff lint/format, pytest and mypy run only when selected. The Package template
  adds build/twine checks. The workflow never publishes a package.
- PySpark Local installs pyspark[sql] and runs local[*]. This adapter accepts
  Python 3.11+ with Java 17 or 21. Java is checked in the selected environment;
  missing Java offers Install Java / Create files only / Cancel.
- Spark Connect Client installs pyspark-client without local Java. Set
  SPARK_REMOTE for an existing compatible server. It cannot coexist with the
  PySpark Local package in the same environment. Existing projects offer only
  the compatible variant; selecting both in a new project is rejected.
- REST API adds FastAPI, uvicorn, src/PACKAGE/api.py and a /health test.
  pytest and its httpx test client are included automatically.
- HTTP client adds httpx/tenacity and a GET helper. It retries transport
  failures and server errors up to three times, with a timeout and backoff.
- SMTP adds a standard-library helper and .env.example with empty credentials.
  It sends only when called, supports verified SSL/STARTTLS and does not retry
  sends automatically. Export variables yourself; .env.example is not loaded.

Each has a generated guide in docs/guides/capabilities. Existing examples,
edited guides and environment values are preserved. Unedited known generated
guides can receive current instructions. Add Modules refreshes a generated
CI workflow only if it still matches its recorded hash; edit its checks yourself
after making manual changes. See [MS-02 details and validation](MS02_MODULES.md).

Quick selects Ruff. Standard selects Ruff, pytest with coverage and pre-commit.
Strict selects Ruff, pytest with coverage, pre-commit and mypy. Custom lets you
choose individual tools, including none.

## Python and dependency managers

The project manager owns libraries and the environment. The Python manager
supplies the interpreter. You can combine uv, Poetry, PDM and Hatch with one
another or use an existing full interpreter path. Conda owns both roles and
uses .conda; the others use .venv.

uv uses uv.lock, Poetry uses poetry.lock, PDM uses pdm.lock and Hatch uses
pylock.toml. Conda uses environment.yml and platform-specific installed
snapshots. All record the exact Python patch and retain it when adding modules.
Provider catalogues can offer different latest patches for the same minor line.

Files-only creates or verifies the environment. uv, Poetry and PDM resolve a
lock without installing project packages. Hatch defers locking because its
lock command synchronizes dependencies. Conda installs Python and pip, records
the desired specification and snapshots the installed packages only.

Read [manager commands and files-only behavior](guides/project-manager.md)
and [Python choices and limitations](guides/python-managers.md). Poetry's Python
download feature is experimental. Hatch cannot supply every exact patch.

## Missing tools

The creator checks tools when needed and asks before installing them:

- uv: install or cancel.
- Poetry, PDM or Hatch, when selected: install using the chosen tool installation mode, select an installed
  executable or cancel.
- Conda: select an installed executable or configure its path; distribution
  installation and licence acceptance are not automated.
- Quarto: install, create files only or cancel.
- Git, when needed: install, continue without Git or cancel.
- Recommended VS Code extensions: a consolidated installation offer.

Windows and WSL tool installations are independent. If VS Code blocks a WSL
UNC host, review security.allowedUNCHosts for that intended host or open the
workspace through Remote WSL. The creator does not change this protection.

## Extend an existing project

Open the project folder and run
Python Project Creator: Add Modules to Current Project.

Select missing modules and choose whether to install their packages. The
creator includes required modules automatically, retains the project's manager
and Python patch, preserves existing dependency constraints and adds missing
configuration and guides. Existing user values take precedence. Malformed
TOML or JSONC stops the configuration update.

Compatible projects without a creator manifest can be adopted with consent.
Adoption requires explicit PEP 621 project dependencies and a dev dependency
group. Conflicting manager files must be reconciled first. The creator does not
switch an existing project between managers. Conda currently supports the
conda-forge channel; PyPI fallback requires approval.

## Documentation inside your project

README contains a modular explanation of existing project files. Practical
guides are in docs/guides, including guides for the selected manager, Python,
VS Code and selected modules. Each project also receives project-creator.md and
a guide for its template. ML and Bayesian Marketing include the Data Science
guide too. Package explains build, twine checks and intentional TestPyPI upload. Existing guides and hand-edited README content
are preserved. A manually edited structure section is not replaced automatically.

When Conda is selected as Python manager, it is also selected as Project manager.
The Project manager question is skipped; the Conda option explains both roles.

Tool installation mode is configured in Extension Settings or through
Python Project Creator: Configure Tool Installation. See [the installation guide](guides/tool-installation.md).

## Guide categories

Only docs/guides/README.md stays at the guide root. Selected guides are grouped
under project, environment, templates, development and capabilities. Empty
categories are not generated. Add Modules migrates recognized flat guides and
repairs index links while preserving their notes. Conflicting old/new copies
stop the update before writes. Unknown user files are left untouched.

## Capability selection

Each new project starts with all optional capabilities unchecked, regardless of
the previous selection or template suggestions. The list is grouped into
Notebooks and reports, Data access, Spark processing, APIs and communication,
and Automation. Required module dependencies are still added automatically.

## Refresh project guides

Run Python Project Creator: Refresh Project Guides from the Command Palette.
It updates recognizable, unedited guides and fills missing guides for modules
already recorded in the project manifest. It does not install libraries, run
Python, change the manager or alter application source. Output lists preserved
manual or unknown guide versions. Add Modules also performs the same safe update.

If the manager CLI works through the creator but not by name in a terminal,
use its actual executable path from Output or the configured toolPaths setting.
Generated VS Code guides explain the PowerShell call operator and WSL quoting.
Direct tool installation leaves global PATH unchanged.

## Database access

Select SQLAlchemy to add the toolkit. SQLite works without an extra driver or
server. For another database, add its appropriate driver using the selected
project manager; the generated SQLAlchemy guide contains PostgreSQL, MySQL/
MariaDB and SQL Server examples and explains system prerequisites.

There is no database catalog, driver-selection wizard, server installation or
credentials form. These are application/infrastructure choices. A driver import
is only an environment check: validate actual access with a connection and query.
Store credentials outside tracked files. Windows and WSL system components are
installed independently. Future database integrations are considered separately.


## Databricks development starter — 2026-12-07

Scope: use cases 1–4 (existing company checkout, new project, notebooks, reusable
Python logic and local tests). New Project offers an unchecked Databricks capability;
Add Modules supports creator projects. Configure Databricks works independently of
manifest adoption and does not run manager tools or rebuild the environment.
Existing root databricks.yml is validated as YAML and preserved byte for byte.
New configuration contains the final project-derived bundle name, a dev development
target, optional HTTPS workspace host and sync exclusions. Authentication and compute
selection belong to the official Databricks extension. No credentials, uploads or
paid compute are created by PPC. Optional .ipynb, src/package/databricks_example.py
and unittest demonstrate shared logic with expected total 42. Examples are not Spark
connection tests. Conflicting example sets and existing guides are preserved.
Missing VS Code settings use manual Databricks Python setup; existing settings win.
The local environment remains under the project's manager. Connect/runtime matching,
SQL clients, production Jobs/Workflows and CI deployment remain separate follow-up work.
A complete remote acceptance test requires an authenticated company workspace.
The new starter does not qualify every cloud/runtime combination.
