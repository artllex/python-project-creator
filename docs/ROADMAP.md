# Python Project Creator — roadmap

Current status: 7 December 2026. This is a local review candidate, not a
published stable release. The working directory remains unchanged.
The canonical PM milestones retain their identifiers and revision history.

## Current milestones

- MS-01 — Stabilization: completed within its agreed scope. Parsing, manual
  settings, pins, Windows/WSL routing and first-use fixes are implemented.
- MS-02 — Capabilities: implemented for New Project and Add Modules.
  GitHub Actions, PySpark Local, Spark Connect Client, REST API, HTTP client
  and SMTP have generated examples and guides.
- MS-07 — Python and project managers: implemented. uv, Poetry, PDM, Hatch
  and Conda are supported; Existing Python can supply an interpreter.
  Conda owns both roles. Windows and WSL installations remain independent.
- MS-08 — First cleanup: completed. File planning, conflict protection,
  manager policies, process cancellation and build cleanup remain in place.
- MS-09 — Documentation coverage: completed. All current templates and
  modules have guides, grouped by category. Coverage alone does not establish
  beginner usability; the follow-up belongs to MS-11.
- MS-11 — Beginner guides and maintainability: implementation and validation
  in progress. First examples, expected results, troubleshooting, safe guide
  updates, configuration-based detection, shared catalogs, generator/backend
  boundaries, shared test setup and measured Conda metadata lookups.

## Presets and application groups — 9 December 2026

Step 2 chooses a template/preset. Step 3 preselects its libraries in the complete
application-group catalog, including Polars. ML and AutoML are separate presets;
Marketing and Econometrics are also available. Short examples stay optional and
are off by default in Project setup (now Step 7). Existing-project changes remain
additive. See [implementation and verification](GROUPED_LIBRARIES_AND_PRESETS.md).
MS-17 records the future first-step language choice: Python, R, Julia.

## MS-03 — AI templates, planned

- Deep Learning extends Data Science with torch, torchvision, tensorboard,
  models/checkpoints and a short optional example (off by default). Offer CPU/CUDA

  deliberately; do not install device drivers automatically.
- Generative AI extends Deep Learning with transformers, diffusers, accelerate,
  safetensors, datasets and huggingface-hub for local text/image/multimodal work.
  Do not download models automatically.
- LLM Application stays lightweight and provider-neutral, using pydantic,
  pydantic-settings, httpx and tenacity, with configuration, clients, schemas,
  prompts, services and a secret-free .env.example.
- Provider SDKs, RAG and vector stores can follow as separate capabilities.

## MS-04 — Release preparation, planned

- Complete the cross-platform GUI/E2E release matrix, including heavy templates
  and PySpark Local on WSL with compatible Java.
- Validate the final VSIX and execute the generated workflow on hosted GitHub
  Actions. Creating a workflow is not evidence that a hosted run passed.
- Keep README.md as the primary English introduction and README.pl.md fully
  Polish. Full wizard/manifest localization remains planned.
- Review documentation and package contents for release. Publish only after
  separate user approval; do not infer approval from a local commit or VSIX.

## MS-05 — Project Manager layout, planned

Important integration milestone: product/source should be the programming
project root inside a PM project. Preserve the PM root, UUID and management,
AI and product areas. Support both PM and ordinary projects without creating
PM automatically. Design adoption/migration, opening the right VS Code folder,
Windows/WSL routing and one clear documentation source. Do not move the
extension's current files as part of this cleanup.

## MS-06 — Database access documentation, completed

Scope narrowed by user decision on 7 December 2026. Keep SQLAlchemy as an
optional capability; do not add a comprehensive database catalog or a driver
selection/installation step. The generated guide explains SQLite, separate
drivers and servers, manager-specific installation examples, system prerequisites,
credentials and the difference between loading a driver and connecting.

Manual tests passed: SQLite; psycopg installation/loading; PostgreSQL 17.12 in
a temporary Docker container with SQLAlchemy/psycopg 3.3.9, transaction and
readback. This is not a claim that every database/provider combination is tested.
Future concrete integrations require a separate justified scope and approval.
MS-13 remains an assessment of ideas, not a reinstated catalog commitment.

## MS-10 — Remote execution, planned

Separate file location, development environment, Python provider, project manager
and compute backend. A cloud service is not another Python manager choice.
Suggested order: Remote SSH/general Linux; Jupyter/JupyterHub; Spark Connect
(already shared with MS-02); Databricks Connect; official Colab integration;
then assessment of Azure ML, SageMaker and Vertex AI Workbench.

Each integration needs a guide, connection test, compatibility/authentication
rules and a clear statement of where files, packages, tests and debugging run.
No automatic paid compute creation or secrets in manifests. Containers and
Codespaces, Docker and application settings remain later considerations.

## Evidence and history

Historical percentages and earlier failures remain in their dated reports;
they do not override the current status above.

- [Specification](PROJECT_SPEC.md)
- [Initial stability](STABILITY_REPORT.md)
- [Manager validation](MANAGER_VALIDATION.md)
- [Manager combinations](COMBINATION_VALIDATION.md)
- [First cleanup](CLEANUP_REPORT.md)
- [Documentation coverage](DOCUMENTATION_AND_STABILITY.md)
- [MS-02 validation and trust fix](MS02_MODULES.md)
- [Beginner documentation and second cleanup](BEGINNER_GUIDES_AND_CLEANUP.md)


## MS-14 — Databricks development starter

Implemented locally for use cases 1–4: optional capability, existing-folder command,
safe bundle preparation, official-extension recommendation, notebook/shared-code/test
example and beginner guide. Existing company bundle configuration and environments
are preserved. Databricks Connect, SQL access and production deployment are outside
this milestone. Local verification and VS Code host evidence are recorded in the
Databricks implementation report; authenticated workspace execution remains pending.
This starter is a bounded part of the MS-10/MS-13 ideas, not completion of cloud support.


## MS-12 — Optional editor setup, implementation under verification

The new-project wizard records save behaviour (off/format/format+Ruff fixes),
optional document/config and web formatters, tasks, Python debugging, basic type
analysis, and the extension-installation choice. Only selected features generate
configuration; comments group settings. Existing manual settings take precedence.
Task and launch updates require unchanged recorded generated content; conflicts
abort the staged configuration update. Missing extension installation reports
partial failures without losing the created project.

## MS-15 — Language-aware formatting of embedded code, planned

Route Markdown/Quarto code blocks through their language formatter without
executing code. Preserve fences, Quarto options and incomplete/unknown snippets;
avoid competing save handlers, loops and overwriting concurrent edits. Include
compatibility checks, dependencies, beginner guides and real save tests.
This is separate from document formatting in MS-12.

## AI and custom packages — implementation

MS-03 is now active: AI presets/libraries, reorganised capabilities and additional
requirements entry/import are implemented. Details and qualified test coverage:
[AI libraries and import](AI_LIBRARIES_AND_IMPORT.md). GPU and every possible
framework combination are not implied by generation tests. MS-17 stays separate.

## Public preview candidate - 13 December 2026

MS-04 release preparation now has an MIT-licensed 0.9.0 pre-release VSIX candidate.
See [artifact, verification and remaining release limits](RELEASE_0.9.0.md).
This supersedes old readiness summaries, without marking the complete release
matrix or publication as finished. Spark Connect server acceptance remains pending;
the Databricks extension's Client-1 Python-script issue was deferred by the user.
