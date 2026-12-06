# Development and review

The extension is a local 0.8.1 review candidate. Publication is not authorised.
The main README is the short English introduction; README.pl.md is its Polish
counterpart. Neither file changes the wizard's interface language.

## Build

Run from the extension repository:

npm ci
npm run compile

Use the VS Code launch configuration Run Extension (compile first) to launch
an Extension Development Host. The prebuilt configuration uses the current out/.
Commit rebuilt out/ alongside changes to TypeScript sources.

## Validation

Run checks appropriate to functional changes. Do not rerun the suite for each
copy or Markdown-formatting edit.

npm run verify

Opt-in tests invoke real CLIs and install Python and packages in disposable
projects. They do not automatically approve missing tool installation.

node tests/manager.integration.js uv uv
node tests/manager.integration.js poetry poetry
node tests/manager.integration.js pdm pdm
node tests/manager.integration.js hatch hatch
node tests/manager.integration.js conda conda

The first argument selects the project manager; the second selects the Python
provider. Use PPC_TOOL_PATHS as a JSON mapping to override test-tool locations.
The script defaults to PDM/Hatch tools in .runtime-tests/manager-tools/Scripts
and Miniforge in .runtime-tests/miniforge. Set PPC_WSL=Ubuntu-22.04 for WSL;
its test defaults use /var/tmp/ppc-validation. PPC_TEST_EXTRAS=1 adds an httpx extra
requirement to exercise Conda's explicitly approved PyPI fallback.
Run these scenarios sequentially: provider downloads may update shared managed
Python installations. Tests use a VS Code API adapter, not wizard-dialog E2E.

The earlier npm run test:runtime remains the uv/Poetry compatibility smoke test.

npm run test:host

The host integration uses installed VS Code and Ubuntu-22.04. It checks actual
extension activation, file creation and updates through Windows and WSL UNC.
It uses a disposable VS Code profile that allows wsl.localhost.

## Architecture after the second cleanup

moduleCatalog owns module identifiers, guide presentation, capability groups,
asset declarations and detection metadata. JSON resources retain dependency
definitions. guideCatalog owns paths and categories. guideMigration handles old
flat files; guideOwnership protects generated content and manual edits.
projectDocumentation plans the update; Refresh Project Guides exposes it without
installing packages. render remains a facade for the established import paths;
pyprojectConfig, vscodeConfig, projectDependencies and ciWorkflow own their
respective implementations. interpreterBackends separates modern/legacy APIs
from event scheduling and shared interpreterPolicy ownership rules.

Manager integration tests share runtimeTools and the existing VS Code harness.
PPC_SPARK=none runs the MS-02 manager/documentation checks without a Spark package.
The default Spark Connect scenario remains separate. HTTP/SMTP guide code is
executed without network connections or email delivery.

## Performance check

node tests/conda-search.benchmark.js

This opt-in script issues metadata searches only. It warms the same package
cache, alternates serial/three-worker measurements and writes a JSON report.
Set PPC_CONDA to override the executable and PPC_WSL for a WSL distribution.
Only availability lookups run concurrently; installation and planned writes
remain ordered. The pool drains started lookups before propagating a failure.
Do not treat warm-cache lookup speed as whole-project installation speed.

## Current limits

Release coverage is tracked in ROADMAP.md under MS-04. The review VSIX, native
trust regression and selected Windows/WSL scenarios are exercised separately;
they do not establish exhaustive GUI coverage or a hosted GitHub Actions run.
Edited guides and unknown older guide variants are intentionally not overwritten.
Detection of user-defined applications remains conservative and is reviewed
during adoption; the creator does not execute Python files to classify them.
