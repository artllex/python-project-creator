# Project manager and wizard flow

The wizard asks, in order:

1. Project location
2. Project template
3. Python version
4. Project manager: uv or Poetry
5. Project setup
6. Project capabilities
7. Development tooling (plus an individual selection for Custom)
8. Project name

The suggested name is python-project-TEMPLATE-NN, starting at 01. The wizard
looks at existing names in the chosen parent folder and suggests one above
the highest matching number. The user can edit the suggestion. Existing
projects are never overwritten if a name becomes occupied in the meantime.

## Managers

uv projects use uv.lock, uv sync, uv run and Hatchling as the build backend.
They do not require the Poetry CLI. Poetry projects keep poetry.lock,
poetry install and poetry run. Both currently use uv to obtain the requested
Python interpreter. Choosing an existing interpreter without uv is not yet
implemented; selecting a dependency manager does not change Python provisioning.

The manifest stores projectManager. Add Modules preserves that selection.
Old manifests without this field retain Poetry behavior. Adoption recognizes
uv.lock; conflicting uv.lock and poetry.lock require reconciliation first.
The selected manager determines generated hooks, commands and guides.

## Profiles

Standard has no Recommended badge. Strict explicitly lists Ruff, pytest with
coverage, pre-commit and mypy. No profile is described as mandatory.

## Other tools

PDM and Hatch also manage Python projects. Conda manages environments and
packages in a broader ecosystem. They are not selectable until their respective
provisioning, updates and documentation are implemented.

https://pdm-project.org/en/latest/
https://hatch.pypa.io/latest/
https://docs.conda.io/projects/conda/en/latest/user-guide/getting-started.html

## Validation

Compilation passed. Targeted stability tests: 23/23, including name sequences,
uv rendering, hooks, guides and preserving the manifest during module addition.
A real Windows uv creation/addition run passed: uv.lock, sync, Git hook,
pytest, Ruff lint and format; Python stayed at 3.11.15. Full uv provisioning
in WSL remains untested because uv is absent there. No database drivers installed.

To repeat the opt-in Windows integration with uv in PowerShell:

$env:PPC_PROJECT_MANAGER = 'uv'
npm run test:runtime
Remove-Item Env:PPC_PROJECT_MANAGER
