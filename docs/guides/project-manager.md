# Project managers and wizard flow

The wizard asks, in order:

1. Project location
2. Project template
3. Python version
4. Python manager
5. Project manager
6. Project setup
7. Project capabilities
8. Development tooling
9. Project name

Custom adds an individual development-tool selection. The project name is
editable and suggested from the selected template, for example
python-project-minimal-01. The next number is above existing matching names in
the parent folder. Existing projects are not overwritten.

## Project manager choices

- uv: .venv, uv.lock, uv sync and uv run.
- Poetry: .venv, poetry.lock, poetry install and poetry run. Local Poetry
  configuration keeps virtualenvs.in-project enabled. The full selected
  interpreter path is passed to poetry env use.
- PDM: .venv, pdm.lock, pdm sync -G :all and pdm run. Local configuration enables
  venv.in_project and python.use_venv. .pdm-python records the local interpreter
  and is ignored by Git.
- Hatch: .venv, pylock.toml, hatch env lock default, hatch dep sync and hatch run.
  The generated environment selects dependency-groups.dev, locked mode and the
  uv installer/locker plugins. Register the source package with the editable
  installation shown in the generated Hatch guide.
- Conda: .conda, environment.yml and platform-specific installed snapshots in
  environment/. Conda manages Python, native libraries and the environment
  together. It must also be selected as the Python manager.

The default Poetry choice remains compatible with existing manifests that do
not have projectManager. New manifests store projectManager, pythonProvider
and pythonExecutable. Selecting a dependency manager does not silently select
the Python provider, except for Conda after the user's confirmation.

See [Python managers](python-managers.md) for interpreter choices and limitations.

## Installation and files only

All choices create or verify the local environment and exact Python pin.
uv, Poetry and PDM also resolve a lockfile without installing project packages.
Hatch defers locking in files-only mode because its lock command synchronizes
dependencies. Conda creates Python and pip, records the desired environment.yml
and snapshots only the packages actually installed at that point.

When installation is selected, the project and selected dependencies are
installed. Generated commands, VS Code interpreter paths, Quarto integration,
pre-commit entries and guides use the selected environment. New hooks invoke
the local interpreter directly, so Git does not need the manager CLI on PATH.

## Conda dependencies

The current adapter uses conda-forge. It preserves manual native and pip
constraints and YAML comments. Other existing channels require reconciliation
before use. The Python pin must agree with the manifest.

Native packages are preferred. PyPI requirements, extras or markers that cannot
be expressed through this adapter require explicit approval for a pip subsection.
The project itself is installed editable with --no-deps after native resolution.
PYTHONNOUSERSITE=1 isolates packages from the user's Python site directory.

The explicit snapshot is platform-specific and covers installed native packages.
The pip snapshot is a diagnostic inventory, not a second universal lockfile.

## Adding modules and adoption

Add Modules retains the project's manager, provider, interpreter and Python
patch. It merges missing dependencies and settings, preserving manual values
and guides. It does not switch an existing project between managers.

Adoption requires compatible PEP 621 metadata and a dev dependency group.
uv.lock, poetry.lock, pdm.lock, pylock.toml and environment.yml identify the
manager. Multiple manager files require reconciliation. A local environment is
reused as Existing Python, or as the Conda environment. Invalid input stops the
affected update. Multi-file writes and external commands are not one transaction.

## Profiles

Quick selects Ruff. Standard selects Ruff, pytest with coverage and pre-commit.
Strict lists Ruff, pytest with coverage, pre-commit and mypy. Custom selects
individual tools. Standard has no Recommended badge.

## Implementation

wizard.ts and pythonManagerWizard.ts collect the choices. pythonProviders.ts
resolves interpreters. projectEnvironments.ts dispatches environment setup;
condaEnvironment.ts preserves and updates the native environment specification.
Both commands share projectProvisioner.ts. managerPolicy.ts defines labels and
run commands; managerGuideContent.ts generates manager-specific instructions.

See [validation evidence](../MANAGER_VALIDATION.md) for actual tested scenarios.

When Conda is selected as Python manager, it is also selected as Project manager.
The Project manager question is skipped; the Conda option explains both roles.
