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
4. Project manager — choose uv or Poetry for dependencies and the environment.
5. Project setup — select Git initialisation, package installation and opening
   in a new VS Code window.
6. Project capabilities — select Jupyter, Quarto and SQLAlchemy as needed.
7. Development tooling — choose Quick, Standard, Strict or Custom.
8. Project name — accept or edit the suggestion, such as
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

Both manager choices currently use uv to install and resolve Python. Choosing
Poetry does not yet remove this interpreter-provisioning requirement.

uv projects use uv.lock, uv sync and uv run; the Poetry CLI is not required.
Poetry projects use poetry.lock, poetry install and poetry run. Both use a
project-local .venv. The resolved Python patch is recorded in .python-version
and retained when adding modules.

If package installation is skipped, the creator still prepares the environment
and lockfile. You can install the packages later using the chosen manager.

## Missing tools

The creator checks tools when needed and asks before installing them:

- uv: install or cancel.
- Poetry, when selected: install through uv or cancel.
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
group. Conflicting uv and Poetry lockfiles must be reconciled first.

## Documentation inside your project

README contains a modular explanation of existing project files. Practical
guides are in docs/guides, including guides for the selected manager, Python,
VS Code and selected modules. Existing guides and hand-edited README content
are preserved. A manually edited structure section is not replaced automatically.
