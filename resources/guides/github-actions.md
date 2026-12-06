# GitHub Actions

The creator writes .github/workflows/ci.yml. A remote is not required to create
the file; execution requires a repository on GitHub with Actions enabled.
No repository, push, secret or remote workflow run is created by the wizard.

## Checks

CI installs the exact .python-version and selected project manager. It runs
Ruff lint/format, pytest and mypy only when selected. The Package template also
builds distributions and runs twine check. It never uploads a package.
Commit the manager's lock/specification before running CI. Hatch files only
requires generating pylock.toml first. CI uses uv to bootstrap portable Python
and manager CLIs for virtualenv managers. Conda supplies its own Python from
environment.yml and does not bootstrap through uv. An Existing Python path from
your computer cannot be reused. Conda resolves its portable specification on the
runner; platform-specific installed snapshots are not Linux lockfiles.

## Maintain the workflow

Add Modules updates the checks only while the generated workflow is unchanged.
The hash comment identifies its original content. Manual edits take precedence;
after editing, maintain subsequent check additions yourself. Existing unrelated
CI files are not overwritten. Actions permissions are limited to contents: read.
Actual hosted workflow execution must be verified in your own repository.
