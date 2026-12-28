# Python Project Creator

[Polski](README.pl.md)

Create a Python project for what you want to do — from a simple script to
data analysis and machine learning.

The wizard guides you through the choices, creates your project files and
helps set up the environment. Your project also includes practical guides
and an explanation of what its files are for.

## Start small, add more later

Start with Custom. When you need more, run
Python Project Creator: Add Modules to Current Project.

Add any of these to the project you already have:

- Jupyter — notebooks for experiments and analysis.
- Quarto — reports combining explanations, code and results.
- SQLAlchemy — database access, with database-specific drivers added separately.
- Ruff, pytest, mypy and pre-commit — formatting, tests and code quality checks.

The creator handles dependencies between modules and preserves your manual
configuration when extending the project.

## Understand your project

The project README explains what belongs where. Short guides show useful
commands and how to use the tools you selected.

Start with a small project and explore more features as you need them.

## Features

- Custom, Data Analysis, Statistics & Econometrics, Bayesian, Machine Learning,
  AutoML, Deep Learning, Local Generative Models and LLM application presets.
- Custom presets, per-preset choices, additional requirements entry and file import.
- Reports, notebooks, experiment tracking, charts, data access, HTTP/API clients
  and provider SDKs as optional capabilities.
- Ruff, pytest/coverage, mypy, pre-commit, GitHub Actions and distribution tooling.
- Format/fix on save, selected VS Code tasks, Python debugging and extension recommendations.
- Language-aware Markdown/Quarto fenced-code formatting without executing the code.
- Additive updates that preserve dependencies and manually edited configuration.
- Optional short examples, disabled by default, and project-specific beginner guides.

## Get started

1. Install [Python Project Creator](https://marketplace.visualstudio.com/items?itemName=artllex.python-project-creator) from the VS Code Extensions panel.
2. Open a trusted folder and run **Python Project Creator: New Project** from Ctrl+Shift+P.
3. Choose a project location, preset, libraries and capabilities.
4. Select **Existing**, **Local**, **Spark** or **Databricks**.
5. For Local/Spark, enter a Python version and select its provider. Then select
   a separate library manager. Existing uses the selected interpreter's version.
   Databricks prepares workspace files without installing local Python.
6. Choose development tools, editor features, installation actions and a project name.

Supported managers: **uv, Poetry, PDM, Hatch and Conda**. Conda supplies both roles.
Windows and WSL tools are configured separately. Missing tools require approval.
Package installation needs network access; transient uv download errors are retried.

## Commands

- **New Project**
- **Add Modules to Current Project**
- **Change Template and Libraries**
- **Configure Databricks**
- **Use Project Interpreter**
- **Refresh Project Guides**
- **Configure Tool Installation**

All commands use the **Python Project Creator** category in the Command Palette.

**Public preview.** See [known limitations](#known-limitations).

## Requirements and execution

VS Code 1.100 or newer. Python runs in the selected target environment.
Spark Connect requires a compatible Spark Connect server; PPC creates the client,
not the server. Databricks requires a workspace and the official Databricks extension.
Quarto reporting requires its CLI when rendering. Provider SDKs require your own
credentials for API calls; PPC does not call providers or download model weights.

Workspace Trust is required. Explicit installation choices can download tools,
Python distributions and packages. Credentials belong outside source control.
Optional extension installation uses the official VS Code Marketplace.

## Known limitations

- Spark Connect server execution is still awaiting the current manual acceptance test.
- The Databricks 3.3.0 extension can submit `.py` Serverless jobs using an unsupported
  Client-1 environment. Changing the compute version alone does not fix that path.
  Notebook execution is separate; PPC does not patch the third-party extension.
- AI/GPU and every Windows/WSL manager combination are not fully qualified.
- Jupyter local kernel selection uses an upstream compatibility API and can require
  manual selection if that API is unavailable. Explicit languages and kernels are preserved.
- Imported requirements and downloaded packages must be reviewed by the user.

## Development and support

Use **npm ci**, **npm run verify**, then **npm run package:preview** to build a VSIX.
Node/npm are development tools for this extension, not generated Python projects.

[Report an issue](https://github.com/artllex/python-project-creator/issues).
Include VS Code/OS versions, selected managers and a redacted error from
Output > Python Project Creator. Do not include tokens or credentials.

See [development](https://github.com/artllex/python-project-creator/blob/main/docs/DEVELOPMENT.md), [roadmap](https://github.com/artllex/python-project-creator/blob/main/docs/ROADMAP.md) and
[changelog](CHANGELOG.md). Some development reports describe earlier wizard layouts.

## License

[MIT](LICENSE).
