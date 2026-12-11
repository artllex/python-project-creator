# Presets followed by libraries grouped by application

Implemented 9 December 2026 after the user's approval of application groups.
This replaces the previous combined template/library picker. No AI templates
or R/Julia project support are added by this change.

## Flow

1. Project location.
2. Project template or preset: Minimal, Data Science, Machine Learning, Marketing,
   AutoML, Econometrics, Package.
3. Libraries by application: the complete catalog, initially checked from the
   chosen preset. Any registered package can be added to any preset.
4. Python manager.
5. Python version for managed runtimes.
6. Project manager (skipped for Conda).
7. Project setup, with optional short example generation off by default.
8. Additional capabilities.
9. Development tooling.
10. Project name.

Minimal starts with zero libraries. ML selects NumPy, pandas, SciPy, scikit-learn,
XGBoost, LightGBM, CatBoost, Optuna and SHAP. AutoML selects the Data Science set,
scikit-learn and PyCaret >=3.3.2,<4. Marketing keeps the compatible historical ID
bayesian-marketing and its Data Science/PyMC/PyMC-Marketing/ArviZ preset.
Econometrics selects NumPy, pandas, SciPy, statsmodels and Matplotlib.
Data Science and Package keep their initial library sets. These are presets,
not exclusive restrictions or claims of compatibility for every possible mix.

## Catalog and dependencies

src/libraryCatalog.ts has 23 libraries in 12 application groups. Each package
appears once. SciPy's main group is Numerical computing; statsmodels is under
Statistics and econometrics; pandas and the newly supported Polars are under
Data wrangling. Other groups cover access/formats, Bayesian modelling, marketing,
ML, AutoML, optimisation, interpretation, visualisation and distribution tools.

Group checkboxes select/clear all members, including hidden ones. Individual
checkboxes produce a partial count. Expansion/collapse retains selection. A
library can still be installed transitively when its direct checkbox is off.
Build and twine are development requirements even outside the Package preset.

Choosing SQLAlchemy here adds its capability/guide and hides its duplicate
checkbox from the later capability step. No database driver is installed.
If SQLAlchemy is not selected here, it remains available in capabilities.

The manifest retains templateId and templateLibraries for compatibility.
Change Template and Libraries uses the same two-stage chooser: keeping a preset
restores recorded selections; choosing another preset starts from its defaults.
Updates remain additive and preserve existing requirements, Python, manager,
modules and user files. Existing dependencies are not uninstalled on deselection.
Add Modules and Refresh Guides restore selections from the common catalog.

An always-generated project/libraries.md guide lists all groups, package purposes
and selected direct requirements. Preset guides, README and wizard numbering
were updated. Hand-edited guides remain protected by existing ownership checks.

## Verification

- 144 regression tests pass. Coverage includes all seven preset defaults, the
  separate stage order, cross-group choices, manifest persistence, SQLAlchemy
  capability bridging/deduplication, current choices vs new preset defaults,
  cancellation, all 35 preset/manager file-generation combinations, template
  transitions and preserving user requirements/files. These are file-generation
  tests, not installation qualification of every possible package subset.
- TypeScript compilation and repository Prettier check pass.
- Actual VS Code 1.150.0: preset selection, subsequent AutoML prefill, adding Polars,
  one statsmodels row, deselection/collapse/re-expand, selecting a collapsed group,
  partial-group state, empty selection, acceptance and cancellation at both stages.
- Existing full extension-host suite passes: five managers, setup/tasks/debug,
  workspace.fs, module updates, manual JSONC, WSL UNC and Remote WSL URI handling.
- Actual Windows Python 3.12.13 and Ubuntu 22.04/WSL Python 3.12.16: generated
  Minimal with Polars, statsmodels and SQLAlchemy; uv sync and lock check; Polars
  aggregation returns 42; SQLite query returns 42; statsmodels import/transform.
  Observed versions: Polars 2.2.0, statsmodels 0.15.0, SQLAlchemy 2.1.10.
- A review VSIX is packaged and checked; the grouped picker is also tested from
  its packaged runtime. Nothing is published or installed into the normal profile.

VS Code's update launcher can return before its current-version child finishes.
The two host launchers now wait for their result files with a bounded timeout,
rather than treating the initial launcher process exit as test completion.

Evidence under .runtime-tests: grouped-regression.log, grouped-format-check.log,
grouped-picker-host.log, template-picker-host-result.json, grouped-full-host.log,
grouped-runtime-windows-result.json, grouped-runtime-wsl-result.json,
grouped-runtime-windows.log, grouped-runtime-wsl.log, grouped-vsix.log.
Explicit runtime test: node tests/grouped-libraries.integration.js; set
PPC_WSL=Ubuntu-22.04 for WSL using the existing disposable test uv installation.

Human acceptance of the new workflow is the next check. MS-03 AI work and MS-17
language-first creation remain separate planned work.

## Compact group layout

The current Step 2 title is Project preset. Numerical computing and data wrangling
share one group; ML models, Optuna and SHAP share another. Nine groups now expose
26 libraries. AutoML includes PyCaret, FLAML (with automl extra), TPOT and
AutoGluon Tabular. The preset still selects its original PyCaret engine; the new
engines are optional alternatives and their combined installation is not qualified.
All groups start collapsed and retain horizontal separators.

## Model and statistics refinement

Statistics, econometrics, probability, Bayesian modelling and marketing now share
one group. ML models are separate from ML tools (Optuna, SHAP, MLflow). The ML
preset selects every registered model library and all three ML tools. The catalog
now has eight groups and 27 libraries. MLflow is a package selection only: no
tracking server, run, cloud resource or credentials are configured automatically.
145 regressions and the native group picker passed after this refinement.
