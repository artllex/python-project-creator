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
