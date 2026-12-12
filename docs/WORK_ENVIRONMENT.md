# Program capabilities, development tools and execution environment

The new-project wizard separates three questions: what the program does, how it is developed, and where it runs.

1. Location
2. Preset (optional variant)
3. Libraries
4. Program capabilities: data access, visualisation, AI/API functionality, HTTP/REST/email, Quarto reporting
5. Development tooling: Quick/Standard/Strict/Custom; Custom includes Ruff, pytest, mypy, pre-commit, GitHub Actions, build and twine
6. Execution environment: Local or Databricks
6.1. Optional local execution infrastructure: Jupyter, PySpark Local or Spark Connect (Local only)
7. Python manager
8. Python version (omitted for an existing interpreter)
9. Project manager (omitted when Conda already owns both roles)
10. Project setup / Save preset
11. Optional Databricks configuration for a project

Local includes Windows or WSL according to the selected location. Databricks keeps local managers and development tooling and uses workspace notebook/Spark infrastructure; the local infrastructure picker is skipped. Selecting Databricks does not authenticate, create cloud resources or install Spark/Connect automatically.

Quarto is a program capability. Its current execution implementation still requires local Jupyter and the Quarto CLI. Selecting Quarto resolves those technical dependencies even when the local infrastructure checkbox is unchecked. This refactor does not claim remote Quarto execution or deployment of all runtime dependencies to Databricks.

Environment and infrastructure choices remain part of independent preset memory. Older capability selections are migrated: Jupyter/Spark move to infrastructure; CI/build/publish move to Custom development tooling while preserving the previous profile's tools. Stage renumbering preserves older manager, environment and tooling preferences.

Changing a template in an existing project also offers environment/infrastructure selection. Updates remain additive: choosing Local does not delete existing Databricks configuration. Add Modules identifies infrastructure separately from program capabilities.


## AI libraries and development tool selection

LangChain, LangGraph and LlamaIndex are Step 3 libraries under LLM application foundations. LLM preset variants preselect their corresponding library; deselecting it also removes its associated integration from the generated selection. AI provider APIs remain capabilities. Visualisation immediately follows Reports in capabilities.

Every Step 5 profile (Quick, Standard, Strict, Custom) now opens the complete tool checklist, including pre-commit, GitHub Actions, build and twine. Profiles provide initial selections; users can edit them without choosing Custom first. An edited selection becomes Custom. Changing profile deliberately resets that checklist to the new profile's defaults. Existing custom selections are migrated.


## Current reporting and development selection

MLflow is selected in Step 4, under **Reports and experiment tracking**, alongside Quarto. It is no longer a Step 3 ML tool. Its full runtime package is added when selected; no local tracking server is started automatically. Visualisation follows reporting; AI providers follows APIs and communication.

Step 5 is now a single development-tool checklist, without Quick/Standard/Strict/Custom preset selection. The first items are Ruff, pytest with coverage, mypy and pre-commit, followed by GitHub Actions and distribution tools. Previously selected tool lists and legacy profile defaults are retained through memory migration.


## Combined local Python screens

Step 6 now lists local Python providers (Existing Python, uv, Poetry, PDM, Hatch, Conda) above a separate remote-compute section. Select exactly one source. Choosing Databricks retains its previous local-development setup flow for now; no new workspace behaviour is introduced.

For local Python, Step 7 combines the Python version input with a single dependency-manager choice and local notebook/Spark infrastructure choices below. Typing a version does not hide list items. Existing interpreter versions are read and validated against that interpreter; Conda manages both roles. Quarto's required Jupyter dependency is retained. Local final setup follows as Step 8.

Pydantic and pydantic-settings remain Step 3 libraries under LLM application foundations, not development tooling.
