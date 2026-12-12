# Libraries, AI and additional packages

Step 2 chooses a **Project preset**, grouped by application:
Custom selection (Custom); Data analysis (Data Analysis, Statistics & Econometrics,
Bayesian); Modelling (Machine Learning, AutoML, Deep Learning); and
Generative AI (Local Generative Models, LLM Applications - API).
Descriptions list the starting libraries and capability recommendations.
Step 3 lets you customise the libraries.
All groups start collapsed; expand with the arrow. A group checkbox selects or
clears its libraries. Its description lists selected packages, including when
collapsed. Dependencies can install an unchecked package indirectly.

## What belongs where

Step 3 groups data preparation and numerical computing; statistics/econometrics/
probability/Bayesian/marketing; ML models; ML tuning/interpretation/tracking;
AutoML; deep learning; generative AI; and LLM application utilities.
The ML preset selects all registered classical models and ML tools.
AutoML offers PyCaret, FLAML, TPOT, AutoGluon Tabular and H2O. These are
alternatives; the AutoML preset does not install every engine together.

Capabilities separately offer database access (SQLAlchemy), Excel (openpyxl,
XlsxWriter), Arrow/Parquet, Matplotlib/Seaborn/Plotly, build/twine, AI providers
and application frameworks. Presets preselect recommendations there; you may
uncheck them. Each capability includes its own guide. Database drivers and
servers are separate. Installing MLflow does not start a tracking server.

## Enter or import your own packages

In Step 3 use the **+** button to enter comma-separated requirements:

```text
requests, rich>=13, numpy>=1.26,<3, uvicorn[standard]
```

The **folder** button loads a UTF-8 `.txt`, `.in` or `.json` file. Text supports
one requirement per line or comma-separated entries and `#` comments. JSON is
an array of strings, for example `["requests", "rich>=13"]`.
Imported entries are merged with your current additional list and shown for
review before confirmation. Edit the list with +; an empty input clears it.
Cancelling the input/file dialog preserves the previous list and checkbox state.

Names, extras and version comparisons are supported. URLs, local paths, editable
installs, environment markers, pip flags and `-r` includes are rejected with an
explanation. Limits: 256 KiB and 200 entries. This imports a package list, not a
complete pip configuration or a lockfile. Package names must still exist in your
configured package index. Repeated bounds for the same name are combined.
Custom bounds take priority over a catalogue's bare requirement in a new
project. The selected manager resolves compatibility and generates its lockfile.
Additional packages are runtime dependencies; package build/publish capabilities
add development tools instead.

## AI choices

PyTorch, TensorFlow, Keras and JAX are separate choices. Selecting Keras asks for
its backend and includes that framework. `KERAS_BACKEND` is set in generated
VS Code terminals/tasks/debugging and recorded in `.env.example`. For notebooks
or external shells set it before importing Keras, then restart an existing
kernel if needed. `.env.example` is a reference, not an automatically loaded file.
See [Keras backend configuration](https://keras.io/getting_started/).

For unpinned PyTorch, choose CPU or an official CUDA wheel index matching your
driver. Wheels are resolved for the selected Python/OS and recorded as direct
requirements; they are platform-specific. Use a separate environment for another
OS or Python ABI. If you enter custom PyTorch version bounds, those constraints
are preserved and the manager's package-index defaults apply instead of automatic
CPU/CUDA wheel selection. Inspect the distribution before GPU use.
TensorFlow CUDA requires Linux/WSL; native Windows uses CPU. JAX here uses CPU.
H2O installation checks for Java; creating files does not start an H2O cluster.
Drivers, runtimes and package compatibility must match your system.

Generative AI offers Transformers, Diffusers, Accelerate, Safetensors, Datasets
and Hugging Face Hub. LLM utilities include Pydantic, pydantic-settings, HTTPX
and Tenacity. AI capabilities include OpenAI, Gemini, Anthropic, Azure OpenAI,
LangChain, LangGraph and LlamaIndex. Matching provider adapters are added only
when both framework and provider are selected. Azure and OpenAI share an SDK;
installing that SDK alone does not identify a provider when adopting a project.
The LLM preset recommends LangChain; choose your provider separately.

The creator installs selected dependencies only when requested. It does not
call an AI API, download a model/dataset, train, start services or install GPU
drivers. `.env.example` contains empty provider variables. Supply your own
credentials outside version control; consult each capability guide.

## Existing projects and examples

Change Template and Libraries restores recorded custom packages and AI choices.
Changing a preset resets catalogue defaults but preserves your additional list.
Updates are additive: deselecting does not uninstall existing requirements.
Existing manual dependency constraints, Python, manager and source files remain.
To change an already recorded version constraint, edit the project's dependency
file and refresh the lock with its manager. Unsupported combinations fail through
the manager rather than removing user constraints.

Short example generation remains off by default in Project setup.

## Package catalogue

{{libraryTable}}


Deep Learning starts with NumPy, TensorBoard and the framework variant selected in Step 2; customise it in Step 3.
PyTorch/TensorFlow/Keras/JAX are not installed all together by that preset.
Package build/publish tools remain capabilities, not a starting preset.
Older Package and framework-specific deep-learning preset IDs remain readable.
When editing such a project, its recorded preset appears in a separate legacy
section so that custom choices can be kept without silently converting the project.


## Preset variants and remembering choices

Select a preset in Step 2. Data Analysis and Statistics & Econometrics are direct
choices, without buttons or an intermediate variant list. Change pandas/Polars
or statistical libraries in Step 3 as needed.

Other presets open Step 2.1. Bayesian offers PyMC + ArviZ or Bayesian Marketing;
AutoML offers PyCaret, H2O, FLAML, TPOT and AutoGluon Tabular; Deep Learning offers
PyTorch, TensorFlow, Keras or JAX. Machine Learning uses checkboxes for scikit-learn,
XGBoost, LightGBM and CatBoost, preserving its ML tools. The model subset is remembered.
Rows in these variant/model lists show only Libraries and Capabilities in their
detail line. Back returns to the preset list without committing a new choice.

After Step 3, capabilities are chosen in Step 4, before Python/project managers.
The Python manager is Step 5, Python version Step 6, project manager Step 7,
project setup Step 8, development tooling Step 9 and project name Step 10.

The last accepted variant is remembered separately for each preset in VS Code's
extension state, including across restarts. Accepting a variant updates that
preference even if the remaining wizard is later cancelled; hovering, expanding,
Back and Escape do not accept a new variant. Disabling Remember Last Selection
also disables reading/writing these preferences. No model/API execution occurs.
Step 3 remains fully editable and supports combining libraries. Switching a
variant resets its starting libraries, while retaining your additional package
list. Existing-project updates remain additive and preserve manual constraints.
The chosen variant ID is recorded in the creator manifest and restored for editing.
Polars can be selected in Step 3; other selected libraries may still depend on pandas. Provider APIs remain capabilities.


## Preset memory

Library choices are remembered independently per preset, only in groups originally suggested by that preset; deselecting an entire suggested group is remembered too. Other groups apply to the current project only. Capabilities, managers, Python version, development tooling and final setup choices are remembered per preset. Names, executable paths and connection credentials are not reused.

Use **+ New preset** in Step 2 to start with an empty named configuration. Confirm **Save preset** to save it under **My presets** and return to Step 2 without creating a project. Select it afterward to create a project. Use the trash button to select a saved user preset for deletion, then confirm **Delete**; cancelling preserves it. The restore button beside a preset clears remembered overrides and restores its original definition. Disable **Remember Last Selection** to stop automatic remembering; your explicitly created presets remain available.



## Current wizard sections

After Step 3 (libraries), Step 4 selects program capabilities, including Quarto reports. Step 5 selects development tooling: Quick/Standard/Strict/Custom; Custom also offers GitHub Actions, pre-commit and distribution build/publish tools. Step 6 chooses Local or Databricks. Local optionally configures Jupyter and Spark in Step 6.1; Databricks uses workspace infrastructure. Python manager/version/project manager follow in Steps 7/8/9; final setup is Step 10.

Quarto remains a reporting capability; its current local execution dependencies are resolved automatically. Older remembered choices are migrated into the new sections. This ordering change does not add remote dependency deployment.


## AI libraries and development tool selection

LangChain, LangGraph and LlamaIndex are Step 3 libraries under LLM application foundations. LLM preset variants preselect their corresponding library; deselecting it also removes its associated integration from the generated selection. AI provider APIs remain capabilities. Visualisation immediately follows Reports in capabilities.

Every Step 5 profile (Quick, Standard, Strict, Custom) now opens the complete tool checklist, including pre-commit, GitHub Actions, build and twine. Profiles provide initial selections; users can edit them without choosing Custom first. An edited selection becomes Custom. Changing profile deliberately resets that checklist to the new profile's defaults. Existing custom selections are migrated.


## Current reporting and development selection

MLflow is selected in Step 4, under **Reports and experiment tracking**, alongside Quarto. It is no longer a Step 3 ML tool. Its full runtime package is added when selected; no local tracking server is started automatically. Visualisation follows reporting; AI providers follows APIs and communication.

Step 5 is now a single development-tool checklist, without Quick/Standard/Strict/Custom preset selection. The first items are Ruff, pytest with coverage, mypy and pre-commit, followed by GitHub Actions and distribution tools. Previously selected tool lists and legacy profile defaults are retained through memory migration.


## Combined local Python screens

Step 6 now lists local Python providers (Existing Python, uv, Poetry, PDM, Hatch, Conda) above a separate remote-compute section. Select exactly one source. Choosing Databricks retains its previous local-development setup flow for now; no new workspace behaviour is introduced.

For local Python, Step 7 combines the Python version input with a single dependency-manager choice and local notebook/Spark infrastructure choices below. Typing a version does not hide list items. Existing interpreter versions are read and validated against that interpreter; Conda manages both roles. Quarto's required Jupyter dependency is retained. Local final setup follows as Step 8.

Pydantic and pydantic-settings are selected under Code quality and tests in the final Development and project setup screen. Their packages are runtime dependencies.


## Machine Learning hierarchy in Step 3

Machine Learning is a single collapsed parent containing three independently expandable subgroups: Models, Tuning and interpretation, then AutoML. The parent and subgroup rows show selected counts and package names. Both parent and subgroups start collapsed; collapsing preserves package selections. Searching temporarily reveals matching libraries in the nested groups and clearing the search restores the previous expansion state. Bulk selection continues to reach hidden libraries.

This is presentation-only grouping. The logical groups `ml`, `ml-tools` and `automl` remain separate, so preset memory still stores only originally suggested groups. Placing AutoML under Machine Learning does not make AutoML eligible for a preset that suggested only models and tuning tools. Step 2.1 remains a separate variant screen.


## ML direct selection and aligned details

Machine Learning now proceeds directly from Step 2 to Step 3, without its former Step 2.1 model picker. Models are selected in the expandable Models subgroup. Previously saved model subsets remain valid. Other presets retain their intermediate variant screens.

Descriptions and count lines follow the same indentation level as their labels: ML subgroup details are indented one level and package descriptions follow the package's nesting level. Nonbreaking spaces preserve the visible indentation in native QuickPick rendering.


## Statistical methods and imbalanced learning

Step 3 groups Statistics, econometrics and optimisation into five collapsed subgroups:

| Subgroup | Libraries |
| --- | --- |
| Statistical estimation and tests | statsmodels, scikit-posthocs, pyGAM |
| Specialised econometrics | linearmodels, arch |
| Bayesian modelling | PyMC, ArviZ, Stan — CmdStanPy, PyMC-Marketing |
| Linear and mathematical optimisation | PuLP + HiGHS |
| Survival and duration models | lifelines, scikit-survival |

linearmodels covers panel and instrumental-variable models as well as multi-equation SUR, 3SLS and system GMM. CmdStanPy is the Python interface to Stan: running Stan models requires a separately configured CmdStan installation and compatible C++/Make toolchain. PPC does not install these native tools. PuLP is selected with its HiGHS extra (`pulp[highs]`) to include a solver dependency.

Machine Learning → Tuning and interpretation also offers `imbalanced-learn` for over-sampling, under-sampling, SMOTE and resampling pipelines. Fit resampling only on training data or inside a cross-validation pipeline, never before splitting the full dataset.

These additions are optional and do not expand preset defaults automatically. SciPy remains in data preparation; scikit-learn remains under ML models. Pingouin, distfit, fitter, Bambi, NumPyro, PyFixest, Pyomo, standalone HiGHS and OptBinning are omitted from the curated checklist; additional requirements can still be entered manually.


## AI and general application capabilities

AI contains Deep Learning, LLM application foundations and Generative AI subgroups. Pydantic and Pydantic Settings are selected under Code quality and tests in the final Development and project setup screen, independently of AI. LLM presets retain their recommendations. Pydantic Settings requires Pydantic.
