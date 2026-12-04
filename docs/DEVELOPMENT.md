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

Optional real-process integration creates disposable folders under
.runtime-tests and installs the selected tools only in those test environments:

npm run test:runtime

For uv, set PPC_PROJECT_MANAGER=uv before running that command. The test uses
a VS Code API adapter and real Windows uv/Poetry/Git processes; it is not a
wizard-dialog E2E test.

npm run test:host

The host integration uses installed VS Code and Ubuntu-22.04. It checks actual
extension activation, file creation and updates through Windows and WSL UNC.
It uses a disposable VS Code profile that allows wsl.localhost.

## Current limits

Full Python provisioning inside WSL remains unverified because uv is missing
there. The uv manager branch has passed real Windows creation, module addition,
Git hook, pytest and Ruff checks. Complete wizard-dialog E2E, heavy template
environments and a packaged VSIX still need validation before a stable release.

The two dependency managers currently share uv-based Python provisioning.
Existing-interpreter selection without uv is not implemented. Multi-file writes
and external commands are not one transaction with automatic rollback.

The earlier stability report is a dated snapshot; newer functionality is
described in the user guide and feature guides.

## Architecture and feature guides

The command handlers share projectProvisioner.ts. wizard.ts collects options;
the resources/templates and resources/modules JSON files define the selectable
components. moduleGraph.ts resolves dependencies. projectFiles.ts creates files;
projectUpdater.ts extends existing projects. TOML and JSONC editing validates
the input and preserves manual configuration.

- [Wizard, manager choice and name suggestions](guides/project-manager.md)
- [Generated structure descriptions](guides/project-structure.md)
- [Complete handoff specification](PROJECT_SPEC.md)
- [Roadmap](ROADMAP.md)
- [Earlier stability evidence](STABILITY_REPORT.md)
- [Language support](LOCALIZATION.md)
