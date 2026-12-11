# Custom template libraries and transitions

The later two-stage preset/application-group workflow is documented in
[Grouped libraries and presets](GROUPED_LIBRARIES_AND_PRESETS.md).
The combined Step 2 description below records the earlier implementation.

Implemented 9 December 2026, following the template audit and user scope correction.
No AI templates are added by this change. MS-03 remains planned.

## User behaviour

- Step 2 uses a native multi-select QuickPick with one active template and
  expandable individual library rows. Full existing presets are selected initially.
- ML exposes scikit-learn, XGBoost, LightGBM, CatBoost, Optuna, SHAP and PyCaret,
  plus inherited Data Science libraries, including statsmodels.
- Data Science and Bayesian Marketing expose all inherited/direct libraries;
  Package exposes build and twine as development dependencies. Minimal has none.
- Checkboxes select direct requirements. A selected library can still pull an
  unchecked library transitively. Python compatibility and resolver constraints
  still apply; custom selection is not a guarantee of every possible combination.
- Step 6 offers Generate a short template example, unchecked by default. This
  creates one small Python file in examples/, with a selected-library example or
  version check, or a standard-library fallback if no libraries were selected.
  Generation does not execute code or fetch sample data. Existing files are kept.
- Change Template and Libraries supports existing creator projects and the
  existing explicit adoption flow for compatible PEP 621 projects. It preserves
  Python, manager, modules, manual requirements, source and example files.
- Transitions are deliberately additive, as stated in the confirmation and guides:
  unchecking does not uninstall existing dependencies. ML to Minimal retains ML
  requirements. Removal is a separate deliberate manager operation.
- The manifest records templateLibraries and templateExample; older manifests
  remain supported. Add Modules and Refresh Guides restore the recorded subset.
- Ordinary Add Modules never re-adds manually removed template requirements.
  Template requirements are merged only for an explicit template update/change.

## Shared catalog

src/templateCatalog.ts is the single list of template identifiers, display names
and inherited-guide relationships used by the loader, manifest validation and
GuideCatalog. Dependency/folder presets remain data in resources/templates/*.json.
The template loader validates module suggestions using the shared ModuleCatalog,
including newer capabilities, rather than a stale seven-module list.
New templates need their resource JSON, guide and one catalog entry; no separate
identifier lists in adoption or guide selection need editing.

## Verification

- 139 regression tests pass, including 25 custom template/manager generation
  combinations, empty selections, manifest validation, opt-in examples, switching
  Minimal -> ML -> Bayesian -> Package -> Minimal, same-template updates,
  preserved manual pins/code/examples, cancellation and repeated updates.
- TypeScript compilation and Prettier check pass.
- VS Code 1.149.1: actual template QuickPick acceptance/cancellation, library
  deselection, collapse/re-expand and switching away/back retain selection.
  The same control passed from the packaged runtime.
- Full existing extension-host test passes, including five manager generators,
  setup, settings/tasks/debug, real workspace.fs, WSL UNC and Remote WSL URIs.
- Review VSIX contents are verified. It is not published or installed into the
  user's normal profile by this change.

## Fresh Bayesian Marketing qualification

The old Python 3.11 test results are historical; they do not qualify today's full
preset. A fresh full preset was generated and installed with uv on Windows
Python 3.12.13 and Ubuntu 22.04/WSL Python 3.12.16. Both passed actual
pymc_marketing import, the guide's two-chain sampling example, az.summary and
uv lock --check. Tested versions: pymc-marketing 1.5.0, PyMC 6.4.0, ArviZ 1.3.0,
NumPy 2.5.5 and pandas 3.1.2. These are observed lock results, not new global pins.

The first Windows guide execution exposed Rich progress-bar Unicode output
failing under CP1250. The guide and opt-in integration test now set
progressbar=False. The final Windows run used a fresh project and passed.
Small sampling diagnostics and missing native compiler warnings are expected
for this installation check; this is not statistical qualification of a model.

Evidence under .runtime-tests: template-regression.log, template-format-check.log,
template-picker-host-result.json, template-full-host.log,
bayesian-current-result.json, bayesian-current-wsl-result.json,
bayesian-current-windows-final.log, bayesian-current-wsl.log, template-vsix.log.
Reproduce the heavy test explicitly with node tests/bayesian-current.integration.js;
set PPC_WSL=Ubuntu-22.04 for WSL (uses the existing test uv installation).

Full package installation across every library subset/manager pair, end-to-end
human GUI acceptance and release publication remain outside these test claims.
MS-17 records the future first-step language choice Python/R/Julia; the current
implementation stays Python-only.
