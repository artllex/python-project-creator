# Audit of disabled editor options

Scope: creator-controlled workspace settings and provisioning choices. User-level
settings, unrelated extensions and manually edited existing project values are
preserved. New negative defaults apply only to manifests with Editor setup;
legacy projects retain their previous policy.

## Findings and changes

| Area | Previous gap | Current behaviour |
| --- | --- | --- |
| Python without Ruff | User format/fix settings could take over | Explicit false for Python format-on-save and never for generic/scoped Ruff fix/import actions |
| Fix off with Ruff | Broad profile source.fixAll/source.organizeImports could still apply | Explicit never for broad actions in addition to Ruff-specific actions |
| Documents/web saved as disabled | Language blocks absent, so profile format-on-save could win | Explicit false for supported languages; no formatter recommendation for disabled feature groups |
| Quarto not selected | Global Quarto save formatting could run | Quarto format-on-save explicitly false unless both documents and Quarto are selected |
| Type checking disabled in saved options | Global basic/strict mode remained possible | Explicit typeCheckingMode off; IntelliSense and unrelated diagnostics remain available |
| Notebooks | Python editor settings do not control notebook save settings | Explicit independent notebook format/fix policy; requires Jupyter and Ruff; Ruff selected as notebook formatter |
| Notebook per-cell actions | Profile source actions could fix imports without full notebook context | Per-cell generic and Ruff actions disabled; supported notebook-prefixed actions follow Fix choice |
| Test discovery | Profile pytest/unittest discovery could activate tools absent from project | pytest follows selected module; unittest discovery disabled |

Notebook format/fix switches are independent. Formatting requires Format, Jupyter
and Ruff. Fixes require Fix, Jupyter and Ruff. Turning either switch off disables
that action without changing the other. Notebook actions do not execute cells.

The full-notebook action requirement follows Ruff's documentation:
https://docs.astral.sh/ruff/faq/#source-code-actions-in-notebooks
https://github.com/astral-sh/ruff-vscode#configuring-vs-code

## Reviewed paths that do not need a global disable

- Extension installation has an explicit recommendations-only early return.
- Optional tasks/launch files are omitted, not inherited from user settings.json.
  Existing task/debug entries are preserved rather than deleted.
- Git initialization, dependency installation, pre-commit hook installation and
  opening the project are guarded by actions/provisioning policy.
- Global VS Code Git/Debug/Task menus and extensions are not switched off.
- Choosing a custom formatter manually remains possible even when save actions
  are disabled. The creator does not remove tools installed by the user.

## Existing configuration and limits

Manual workspace values take precedence during Add Modules and adoption. Explicit
false values already in a project are not silently replaced when modules are
added; review the setting if intentionally re-enabling a feature. New defaults do
not rewrite previously created test projects in bulk.

Resource-specific workspace configuration overrides the corresponding profile
setting. More specific manually configured workspace values remain authoritative.
The audit does not claim control over arbitrary third-party save handlers outside
VS Code's formatter/code-action mechanisms.

## Verification

- TypeScript compilation and regression suite: 114/114 passed.
- Matrix: Ruff/Jupyter/Format/Fix, including independent on/off combinations.
- Disabled document/web/type/testing settings and omitted task/debug configs.
- Existing manual JSONC values and rollback checks remain in the passing suite.
- Real VS Code host: result recorded by tests/run-extension-host.ps1 after this change.
- External formatter and notebook save execution still require representative
  user-profile acceptance. Settings generation is not proof of every installed
  extension's behaviour.

No global settings were changed; no commit or push was performed for this audit.
