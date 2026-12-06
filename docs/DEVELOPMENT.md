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

## Current limits

The manager validation report records real Windows and WSL creation and
module-addition results. Complete wizard-dialog E2E, heavy template environments
and a packaged VSIX still need validation before a stable release.

Poetry Python downloads are experimental; Hatch's distribution catalogue does
not support every exact patch. Conda uses conda-forge, not arbitrary channels,
and its explicit native snapshot is platform-specific. Files-only lock behavior
differs by manager, as documented in the user guide. Existing tool CLIs are
required for Conda; the extension does not install its distribution.
Multi-file writes and external commands are not one transaction with rollback.

The earlier stability report is a dated snapshot; newer functionality is
described in the user guide and feature guides.

## Architecture and feature guides

The command handlers share projectProvisioner.ts. wizard.ts collects options;
the resources/templates and resources/modules JSON files define the selectable
components. moduleGraph.ts resolves dependencies. projectFiles.ts creates files;
projectUpdater.ts extends existing projects. TOML and JSONC editing validates
the input and preserves manual configuration.

- [Wizard, manager choice and name suggestions](guides/project-manager.md)
- [Python managers and interpreter pins](guides/python-managers.md)
- [Manager validation](MANAGER_VALIDATION.md)
- [Generated structure descriptions](guides/project-structure.md)
- [Complete handoff specification](PROJECT_SPEC.md)
- [Roadmap](ROADMAP.md)
- [Earlier stability evidence](STABILITY_REPORT.md)
- [Language support](LOCALIZATION.md)

## Cleanup architecture

managerPolicy.ts owns shared manager metadata and compatibility. Provisioning
passes ResolvedProjectOptions without mutating wizard input. filePlan.ts plans
updates, checks concurrent changes and skips unchanged writes. Guide templates
are resources/guides/*.md; target guides retain manual edits.

verify builds once; compile removes stale outputs after successful compilation.
Use npm run format:check for formatting and npm run test:process-wsl for the
opt-in Linux process-group cancellation test. WSL uses setsid (util-linux).

Process diagnostics include elapsed time. Version checks allow 15 seconds;
package installation has no shared short timeout. Output capture fails explicitly
above 32 MiB instead of returning truncated structured data.

See [cleanup validation](CLEANUP_REPORT.md) for the tested scope and limits.

## Review VSIX

Compile first, then run powershell -File scripts/package-review.ps1.
The pinned vsce tool builds from an allowlisted staging tree. The review package
keeps relative links and has no invented remote repository or publication action.
Its development scripts are omitted; runtime dependencies are included.
Use PPC_PACKAGE_ROOT with tests/run-extension-host.ps1 to validate an installed
review package in an isolated profile. See DOCUMENTATION_AND_STABILITY.md.

PPC_TEMPLATE selects a template in tests/manager.integration.js;
PPC_TEMPLATE_DEFAULTS=1 also includes its default capabilities. Test CLIs must
already exist. A missing Quarto CLI uses files only, without auto-installation.
Run node tests/guide-examples.integration.js after the template scenarios to
execute the examples and local package builds without uploads.

## MS-02 integration checks

Run npm run test:ms02 for the opt-in disposable-project checks of the new modules.
This installs project dependencies using already installed manager tools.
See [MS-02 validation and configuration](MS02_MODULES.md) for manager/WSL cases,
the loopback Spark Connect server test and the limits of hosted-CI validation.

## Native trust transition regression

On Windows with Python and Python Environments installed, run:

powershell -File tests/run-trust-ui.ps1 -ProjectPath "PATH_TO_GENERATED_PROJECT"

The test uses a fresh isolated profile, explicitly enables Python Environments,
keeps trust enabled, clicks the real Trust button and watches for the invalid
interpreter toast through Windows UI Automation. It verifies the project .venv
after startup without manually invoking Use Project Interpreter. Each run uses
a separate profile; normal user trust settings are not edited. The test briefly
shows its own window. -ExpectInvalidToast is a positive control for an old
project with the early generated defaultInterpreterPath still present.
