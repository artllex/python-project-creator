# Quarto SQL virtual-document compatibility

The installed SQLFluff 4.0.2 extension registers onDidOpenTextDocument and queues
linting by filesystem path on open. The installed Quarto extension creates
.vdoc.<uuid>.sql files for embedded language features and deletes them at cleanup.
A queued SQLFluff lint can therefore try to read a deleted temporary file.

PPC formatting already sends SQL via stdin; it accepts sql and {sql} alike.
Removing braces is not a suitable product fix. Disabling all Quarto diagnostics
would also remove useful language-server features and is not enabled by PPC.

The narrow upstream repair is to snapshot virtual SQL document text and lint it
through stdin; closed/empty virtual documents must be ignored. Normal SQL files
retain their existing behavior. The validated source patch is supplied in
SQLFLUFF_QUARTO_STDIN.patch. It was first verified in isolation and then installed after user approval.
Both real extensions and the packaged preview were tested in isolated profiles.
Automatically patching a third-party installed extension from PPC would be
fragile and would be overwritten by updates; it is not part of project generation.

Julia: {julia} is supported by PPC formatting and is a valid Quarto executable
cell. Actual execution uses Quarto's Julia engine (QuartoNotebookRunner) or
Jupyter/IJulia. A document's execution engine must be configured; a mixed-language
formatting fixture is not a promise that all cells can execute together without
an execution environment. See https://quarto.org/docs/computations/julia.html.


## Isolated implementation and results

Source: https://github.com/sqlfluff/vscode-sqlfluff, revision
`30b7cf0294453ae42bf5e7aeffb3be4940001b1b` (package version 4.0.2).
The baseline uses the user's unchanged installed 4.0.2 bundle. The installed
bundle SHA256 before and after the tests is
`bd70eee35ef6be78640e43f4e4c00263893d17a361eb8e437ab303fa2b19b9c6`.
No global extension settings, installed code or user documents were changed.

The patch captures virtual SQL text/version before delayed linting, always uses
stdin for those virtual documents, cancels pending tasks on close/reconfigure/
dispose, and rejects results for closed, repurposed or obsolete virtual documents.
Empty virtual cells do not spawn a CLI process. Normal saved/onType/onSave SQL
behavior is retained. There are no PPC runtime changes to third-party extensions.

Verification in VS Code 1.149.1, real Quarto 1.140.0 and SQLFluff CLI 3.5.0:

- Baseline: deterministic deletion race reproduced; actual Quarto hover produced
  five missing-path errors from temporary virtual SQL documents.
- Patched source and extracted VSIX: deletion race successfully linted through
  stdin; actual Quarto hover had zero missing-path errors.
- Both baseline and patched: normal SQL diagnostics, formatting and file-based
  onSave behavior passed.
- Five source-class unit tests passed: snapshots, close/language-change
  cancellation, normal SQL behavior, stale/empty virtual cells, config/disposal.
- Upstream type checks (explicit Node/VS Code/Mocha types), ESLint and bundle
  build passed. Production dependency audit reported zero vulnerabilities.
- No database connections or SQL execution were used. Only lint/format ran.

Artifacts are SQLFluff-4.0.2-Quarto-compat-preview.vsix and
SQLFluff-Quarto-source-preview.zip in the chat outputs directory. The source
archive includes the patched TypeScript, upstream license and dependency lock.
The preview keeps the official extension ID to avoid duplicate command errors,
but its display name clearly marks it as a local preview. It is not a signed
or official SQLFluff release. Installing it would replace the user's extension;
the user approved installation on 9 December 2026 after a successful manual
isolated test. The installed bundle was verified against the tested VSIX.
Official updates may overwrite it.

## Reproduction

Use scripts/build-sqlfluff-preview.ps1 -SourceArchive <source-zip> to rebuild.
The script creates an isolated build directory, installs locked dependencies,
runs checks and bundles the extension. It does not publish or install it.

The test CLI proxy is tests/fixtures/sqlfluff-proxy; install it only into the
ms15-project test environment. It logs argument/transport metadata and delegates
to the real CLI. A controlled gate makes deletion-after-queue deterministic.
Tests/sqlfluffQuartoHost.js additionally exercises actual Quarto-created virtual
documents. scripts/test-sqlfluff-quarto.ps1 selects baseline/patched source or an
extracted runtime and uses isolated extension and user-data directories.

tests/sqlfluff-compat.unit.js tests the compiled upstream class directly.
This compatibility fork is separate from the PPC VSIX. No upstream issue or PR
was sent. The source patch and verification tools are recorded with the PPC
MS-15 changes. The upstream MIT license is in SQLFLUFF_UPSTREAM_LICENSE.txt.


## Normal installation after acceptance

The user approved replacing sqlfluff.vscode-sqlfluff with the tested preview.
VS Code CLI installed it successfully, and its installed extension.js SHA256
matched the tested VSIX payload. Save work and reload existing VS Code windows
to replace any already loaded extension instance. No global user settings were
changed and automatic updates were not disabled.

To restore the official extension, use the Marketplace installation of
sqlfluff.vscode-sqlfluff version 4.0.2 (force reinstall if necessary), then reload.
The preview retains that same ID, so do not install a second differently named
SQLFluff fork alongside it: their command names would collide.

To regenerate sources without the archived ZIP, clone the upstream repository,
check out revision 30b7cf0294453ae42bf5e7aeffb3be4940001b1b and apply
SQLFLUFF_QUARTO_STDIN.patch. The source ZIP additionally preserves the tested npm
dependency lock. Building/publishing an upstream release is not performed by PPC.
