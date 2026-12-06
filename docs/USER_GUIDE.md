# User guide

The extension creates and extends Python projects for Windows and WSL.
Use a trusted VS Code window. Node.js and npm are needed only to develop
the extension, not to work with the generated Python project.

## New project

Run Python Project Creator: New Project from the Command Palette.

1. Project location — choose the parent folder on Windows or in WSL.
2. Project template — choose Minimal, Data Science, Machine Learning,
   Bayesian Marketing or Package.
3. Python version — enter a minor line such as 3.11 for its latest available
   patch, or an exact version such as 3.11.15.
4. Python manager — choose uv, Poetry, PDM, Hatch, Conda or Existing Python.
5. Project manager — choose uv, Poetry, PDM, Hatch or Conda for dependencies
   and the environment.
6. Project setup — select Git initialisation, package installation and opening
   in a new VS Code window.
7. Project capabilities — select Jupyter, Quarto and SQLAlchemy as needed.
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

Data Science, Machine Learning and Bayesian Marketing initially select
Jupyter, Quarto and SQLAlchemy. You can deselect them. Templates may recommend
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
