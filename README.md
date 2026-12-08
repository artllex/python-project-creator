# Python Project Creator

[Polski](README.pl.md)

Create a Python project for what you want to do — from a simple script to
data analysis and machine learning.

The wizard guides you through the choices, creates your project files and
helps set up the environment. Your project also includes practical guides
and an explanation of what its files are for.

## Choose your starting point

- Minimal — a small project you can grow as needed.
- Data Science — data analysis, statistics and charts.
- Machine Learning — training and comparing models.
- Bayesian Marketing — marketing analytics and Bayesian modelling.
- Package — your own reusable Python library.

Each starting point can be extended with additional capabilities and tools.

## Create your first project

1. Open the VS Code Command Palette: Ctrl+Shift+P.
2. Select Python Project Creator: New Project.
3. Follow the wizard and confirm the suggested project name.

Choose a location and template, then a Python manager. Select uv, Poetry, PDM,
Hatch, Conda or an existing interpreter. Managed Python asks for a version;
an existing interpreter supplies its own. Then choose the project manager.
Conda handles both roles. You can also initialise Git, install packages
and open the project in a new window.

Missing tools are installed only with your approval.

## Start small, add more later

Start with Minimal. When you need more, run
Python Project Creator: Add Modules to Current Project.

Add any of these to the project you already have:

- Databricks — prepare notebooks and Python code for your company workspace.
- Jupyter — notebooks for experiments and analysis.
- Quarto — reports combining explanations, code and results.
- SQLAlchemy — database access, with database-specific drivers added separately.
- Ruff, pytest, mypy and pre-commit — formatting, tests and code quality checks.
- GitHub Actions — automated checks when your project is hosted on GitHub.
- PySpark Local or Spark Connect — local processing or an existing Spark server.
- REST API — a FastAPI service with a health endpoint and test.
- HTTP client — requests with bounded retries.
- SMTP email — explicit sending with TLS and no extra library.

The creator handles dependencies between modules and preserves your manual
configuration when extending the project.

## Work with Databricks

Select Databricks in New Project, or run Python Project Creator: Configure Databricks
inside an existing repository. Keep the company structure or add a small notebook,
Python example and local tests. Existing bundle configuration is preserved.
The generated guide explains connecting, syncing and running through the official
Databricks extension. You choose authentication and compute there.

## Understand your project

The project README explains what belongs where. Short guides show useful
commands, first examples, expected results and help with common problems.
Run Python Project Creator: Refresh Project Guides to update unedited guides
in an existing project while preserving your notes.

Start with a small project and explore more features as you need them.

## Learn more

- [Wizard, requirements and modules](docs/USER_GUIDE.md)
- [Development and current validation limits](docs/DEVELOPMENT.md)


## Optional editor setup

The creation wizard now offers save behaviour, document/configuration and web
formatting, tasks, Python debugging and basic Pylance analysis. Install missing
recommended extensions or keep recommendations only. Each feature is optional;
settings are project-local. See the generated VS Code guide for first-use steps.
Language-aware code-fence formatting is tracked separately in MS-15.
