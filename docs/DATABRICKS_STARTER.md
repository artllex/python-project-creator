# Databricks development starter — 2026-12-07

## Implemented scope

Use cases 1–4: an existing company checkout, a new project for Databricks, notebooks,
and reusable Python logic with local tests. Databricks is an unchecked optional
capability under Cloud platforms. New Project resolves the bundle name after the
final project name; Add Modules offers it in existing creator projects. A separate
Python Project Creator: Configure Databricks command prepares a company folder
without requiring creator adoption or running Python/package-manager commands.
The existing-folder default retains its structure; examples are an explicit choice.

New root databricks.yml contains bundle name, a dev development target, optional
HTTPS workspace host and sync exclusions. Existing YAML is syntax-checked and
preserved, including includes, targets, resources and company sync policies.
Malformed YAML/JSONC stops staged changes before writing. Configuration updates
use the existing conflict-detecting ProjectFilePlan; new projects remain staged.
Missing recommendations add official Databricks and Jupyter extensions. Missing
Databricks environmentSetup uses manual; existing user values always win.
The creator does not authenticate, sync, deploy, install Connect or create compute.

Optional examples: notebooks/databricks_start.ipynb calls
src/<package>/databricks_example.py; tests/test_databricks_example.py verifies the
same logic. Expected total: 42. A conflicting example preserves the entire example
set. Company folders without a manifest use ppc_databricks_example as a separate
sample namespace. No SDK, Spark or notebook-runtime packages are installed by this
capability. For local notebook kernels, select the separate Jupyter capability or
use the company's existing environment. The local example is not a Spark test.

## Verification

- 96 Node tests passed (87 existing plus 9 Databricks regressions).
- TypeScript compilation and repository formatting passed.
- Five manager file-generation paths: uv, Poetry, PDM, Hatch and Conda.
  This is generation coverage, not five remote Databricks runtime qualifications.
- Existing company folder: no manifest adoption, interpreter pin or environment
  created; pyproject preserved; repeat configuration and cancellation verified.
- Existing bundle and manual settings/comments retained; malformed configuration
  rejected; untrusted workspace blocked; guide notes preserved.
- Actual generated example on Windows Python 3.11.15: two unittest tests passed;
  pytest collected the smoke test and two example tests (3 passed); Ruff lint and
  formatting passed; mypy passed on two source files.
- Notebook schema validated and executed with an actual Jupyter kernel using the
  selected Python 3.11.15 interpreter: Total: 42.
- WSL Ubuntu-22.04 Python 3.10.12: the same pure Python tests and notebook cell
  passed. This checks portable example paths, not the project's pinned runtime.
- Real VS Code 1.149.0 extension host passed: command registration, file generation
  for five managers including notebook examples, existing regression scenarios,
  actual workspace.fs updates and WSL routing.
- Review VSIX includes the compiled implementation and required resources.

## Pending remote acceptance

Databricks CLI and the official Databricks extension were not detected locally.
No workspace credentials or company compute were supplied. Therefore no authenticated
bundle validate, actual Workspace sync, Databricks notebook execution, Connect
session or AWS/Azure/GCP qualification is claimed. MS-14 remains active awaiting
that acceptance; the local implementation is ready for GUI review.

Suggested acceptance: create a Minimal project with Databricks, keep the example,
then open a company checkout and run Configure Databricks with the existing-structure
choice. Review generated excludes/settings; install the official extension; choose
the dev target, authenticate, select permitted compute, inspect and enable sync,
then execute the notebook remotely and check Total: 42 and the remote executable.
Follow company policy before starting compute or using Run File as Workflow.

## Boundaries

Databricks Connect/runtime matching, SQL clients, production Jobs/Workflows and CI
are separate follow-up work. The workspace folder must be the intended bundle root;
there is no automatic monorepo bundle selection. Source synchronization does not
install Python dependencies. Git commit/push and Workspace sync are separate actions.
No user test project was changed, no remote publication performed, no version bumped.
Previous MS-06 documentation changes remain in the working tree.

## Official sources checked

- https://docs.databricks.com/aws/en/dev-tools/bundles/settings
- https://docs.databricks.com/aws/en/dev-tools/bundles/reference#sync
- https://learn.microsoft.com/en-us/azure/databricks/dev-tools/vscode-ext/configure
- https://docs.databricks.com/aws/en/dev-tools/vscode-ext/run
