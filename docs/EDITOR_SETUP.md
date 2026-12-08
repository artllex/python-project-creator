# Editor setup implementation

Implemented locally as part of MS-12. MS-15 (language-aware embedded code
formatting) remains planned and is not included in this implementation.

## User-visible changes

Project setup now contains one grouped checklist for project actions, formatting
and development features. The three separate Editor setup screens were removed.
It collects:

- Format and fix on save: checked enables formatting and (with Ruff) Python
  fixes/import organization; unchecked disables format on save for configured languages.
- Optional documents/configuration and web formatting.
- Optional tasks, Python debugger and Pylance basic analysis.
- Installation of missing recommendations, or recommendations only.

Options start afresh for each project and are recorded in the creator manifest.
Adding modules preserves those choices. Old manifests remain valid and retain
their previous behaviour. Existing settings remain authoritative.

Settings have section comments and use language-specific formatters. Ruff owns
Python; Prettier handles selected Markdown/YAML/web languages; JSON/JSONC use the
built-in formatter; TOML uses Even Better TOML; selected Quarto uses Quarto.
No global UI preferences, credentials, SQL dialect, R/Julia installation or
personal interpreter paths are copied from the user's settings proposal.

Tasks and launch.json are optional. Checks run the project environment's Python
with separate process arguments. Dependency synchronization follows the manager;
Hatch/Conda have a sequential task for package installation as well. WSL tasks
include Windows-host routing through wsl.exe, without shell concatenation.
The synchronization command may point to a manager executable resolved on the
current machine. Review it when moving the project to another machine.
Debugging uses the selected Python interpreter. Use Remote WSL for WSL debugging.

New files are readable JSON; settings.json is JSONC. Updates preserve existing
JSONC comments and manual values. Task/launch entries can be refreshed only if
their recorded hashes still match. Manual naming conflicts, malformed files,
unsupported schema versions and concurrent changes stop the staged update.
A generated entry name by itself does not prove ownership.

Extensions are selected from capabilities and Editor setup. Already installed
IDs are skipped. Explicit installation choice does not prompt again. Individual
failures are logged and reported, without discarding the created project.
Installation does not prove extension activation or runtime availability.

## Automated verification

- TypeScript compilation: passed.
- Node regression suite: 109/109 passed.
- New coverage: format/fix/off, conditional recommendations, five manager task
  commands, Windows/WSL argument boundaries, manifest validation, generated files,
  module addition, manual settings, entry ownership, transactional abort, optional
  file omission and partial installation failure.
- Actual Windows uv provisioning: passed. Generated pytest, Ruff lint and format
  check tasks executed successfully using the generated process commands.
- Real VS Code 1.149.0 host: passed, including Editor setup QuickPick acceptance
  and cancellation, file generation for five managers, JSONC preservation,
  module addition, idempotence, WSL UNC files and Remote WSL URI routing.
- Review VSIX: installed into an isolated extensions directory and activated;
  the same real-host checks passed from that installed package.
- Package content validation: runtime dependencies, generated JavaScript,
  resources and guides present; development and project-management data excluded.

## Remaining manual acceptance

MS-12 remains active pending Ctrl+S acceptance for the chosen external formatters
and the full installation/activation flow on the user's actual Windows/WSL setup.
The host tests do not claim to verify every formatter, runtime or network failure.

1. Create a fresh Minimal uv/uv project with Ruff and pytest.
2. In Project setup select Format and fix; Documents/configuration; Tasks; Debugging; Basic analysis.
3. Select installation, review the resulting extensions and any Output errors.
4. Open Python, Markdown, JSON/JSONC, YAML and TOML samples; edit and save them.
5. Check Python fixes/import removal, document formatting and manual Format Document.
6. Run PPC: Check all. Debug a .py file and confirm a breakpoint is hit.
7. Repeat with Format and fix unchecked; verify saving does not format the configured languages.
8. Check selected Quarto and notebook behaviour separately. Embedded-language
   formatting is MS-15, not an acceptance requirement for MS-12.
9. Repeat representative tasks and formatter activation in a Remote WSL window.

The generated beginner VS Code guide includes these workflows and troubleshooting.
No global user settings were changed. No commit, push or marketplace publication
was performed for this change.


### Simplification: one formatting package

Documents/configuration, web formatting and basic Pylance analysis no longer
have separate checkboxes. Format and fix on save enables them together.
Existing manifests retain their saved settings; this change affects new wizard
choices. Tasks, debugging and extension installation remain independent choices.


### Independent save controls and checked defaults

All Project setup items now start checked, regardless of remembered actions.
Format on save and Fix on save are independent. fixOnSave is recorded separately;
older manifests without that field retain legacy off/format/fix semantics.
The full language configuration and basic Pylance analysis do not depend on either
switch. Step 7 capability selection remains unchecked. All four save combinations
are covered by regression tests.


### Expandable Step 6

The accepted expandable picker is now used by the real creation wizard. The
preview and wizard share one implementation. Acceptance returns the stored
choices, including hidden Format/Fix values; cancellation returns no setup.
Separators isolate the save group. The UI bridge ignores intermediate selection
resets during item replacement and never waits for a selection echo after normal
checkbox changes. No extra wizard step was added.


### Individual task selection in Step 6

VS Code tasks is now an expandable checkbox group with descriptions. Its ten
catalog entries share labels/descriptions with tasks.json and the generated
VS Code guide. All task choices start selected; hidden choices survive collapse.
Task IDs are stored in EditorOptions/taskIds and validated on manifest load.
Legacy manifests without taskIds keep all compatible tasks.

Step 6 precedes module selection: descriptions explain requirements, and later
generation filters choices against modules, template and manager. Check all
contains only selected, available check tasks and is omitted when empty. The
Hatch/Conda install aggregate includes its two prerequisite tasks; deselecting a
prerequisite also deselects the aggregate in the picker. Existing manual tasks
are preserved by the normal ownership/conflict policy.

117 regression tests passed, including individual choices, manifest validation,
aggregate dependencies, picker persistence and blank selection without an echo.
Real-host task expansion and selection checks are in tests/extensionHost.js.
The shared guide contains the full task table and a first debugger exercise.
