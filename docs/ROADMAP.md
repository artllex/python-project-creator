# Python Project Creator — roadmap

Current status: 6 December 2026. This is a local review candidate, not a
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

## MS-03 — AI templates, planned

- Deep Learning extends Data Science with torch, torchvision, tensorboard,
  training/evaluation/model examples and models/checkpoints. Offer CPU/CUDA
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

## MS-06 — Optional database drivers, planned

Offer a deliberate database selection and, with consent, the appropriate
Python driver plus any system/client/ODBC requirements. Distinguish SQLAlchemy
from a database driver. Support New Project/Add Modules and guides, independently
on Windows/WSL. Do not install drivers or pyodbc as part of the current cleanup.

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
