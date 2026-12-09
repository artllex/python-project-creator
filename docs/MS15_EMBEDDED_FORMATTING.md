# MS-15: embedded code formatting investigation

Status: complete for the scope below. The user accepted Markdown/Quarto
formatting, option spacing, performance follow-up and the isolated SQLFluff fix.

## Local evidence (9 December 2026)

Tested the repository Prettier 3.5.3 and project Ruff 0.17.6 via stdin.

| Input | Result |
| --- | --- |
| Markdown Python fence, Prettier | Python unchanged |
| Markdown JavaScript fence, Prettier | JavaScript formatted |
| Markdown SQL fence, Prettier | SQL unchanged |
| Markdown Python fence, Ruff | Python formatted; other languages unchanged |
| Quarto `{python}` with `#| echo: false`, Ruff with `.qmd` filename | Parse error; no result |
| Same content, Ruff with `.md` filename | Python formatted; YAML and cell option retained |
| Quarto `{python label="demo"}`, Ruff as Markdown | Python formatted; fence attributes retained |
| Python fence in list, Ruff | Formatted and indentation retained |
| Python fence in blockquote, Ruff | Unchanged: native support is incomplete |
| Invalid Python fence followed by valid Python fence, Ruff | Invalid preserved, valid formatted; exit 0 |

Ruff's help still lists only python/ipynb/pyi extension mappings, so support must
be verified by behavior instead of inferred from that option. The final implementation extracts Python blocks and uses Ruff
Python stdin formatting, so it does not depend on Ruff Markdown support. No Python code from the document was executed.

## Implemented architecture

Use one document-formatting transaction returning edits; never save the document
from a save listener or run independent format/fix commands concurrently.
Respect Format on save separately from Fix on save. Formatting embedded examples
must not remove imports automatically: incomplete snippets are valid documentation.

Prefer native parsers. Ruff can handle supported Python fences in Markdown;
Prettier can handle document layout and supported web/JSON/YAML fences. Quarto
requires explicit handling of executable fence attributes and cell options.
Do not rename the source document to fool language detection; any Markdown stdin
alias must retain the real project directory for configuration discovery.

Use the selected project environment and project formatter configuration.
R, Julia and SQL use explicit stdin adapters to formatter libraries/CLIs. Do not silently install runtimes or drivers. Missing
formatters, unsupported fences and parse errors must preserve original content
and be reported through the PPC output channel, with no repeated toast per save.

## Required acceptance before completion

- Supported languages/aliases and missing-tool behavior documented accurately.
- CommonMark fences, longer delimiters, lists, quotes, CRLF and unclosed fences.
- Quarto frontmatter, attributes, cell options, executable/non-executable blocks.
- Project configuration resolution, Windows and WSL routing.
- Cancellation, bounded execution, concurrent edit/version checks, idempotence.
- Actual Ctrl+S followed by Ctrl+Z/redo, no code execution or document save loops.
- Full generator/manifest/extension recommendations and beginner guide integration.

## Final implementation and verification

The PPC document-formatting provider is registered for Markdown and Quarto.
It returns one edit with version/cancellation checks; it never writes helper
files, saves a document or subscribes to save/undo events. Markdown layout uses
bundled Prettier with embedding off. Fence bodies and delimiters are restored
before language adapters run, preventing unsupported/invalid snippets from being
trimmed by document layout formatting. Quarto prose remains untouched.
CommonMark parsing handles list/quote prefixes and longer backtick/tilde fences.
The Python adapter uses Ruff on each extracted Python block, resolving the
blockquote gap found during the initial native-Markdown investigation.

Adapters: project Python/Ruff, project Python/SQLFluff with raw templating,
Rscript/styler, Julia/JuliaFormatter, and bundled Prettier for web/JSON/YAML.
Aliases, project configuration and missing tools are covered in the generated
VS Code guide. R intentionally uses vanilla startup and default styler style.
Julia supports the common named styles and options in .JuliaFormatter.toml.
The adapters do not promise every third-party formatter option or file-ignore
rule for virtual code blocks. Executable versions are not globally changed.

Verification:

- 128 regression tests PASS, including preservation, invalid snippets, limits,
  unclosed fences ending with a marker inside a comment, cancellation and CRLF.
- Real Windows formatter processes PASS for Python, JavaScript, SQL, R and Julia.
- Project Ruff quote configuration and live Prettier JavaScript overrides PASS.
- Ruff deselection, trust/feature opt-out and concurrent-edit rejection PASS.
- Real VS Code 1.149.1 host, including the extracted review VSIX: five adapters,
  one undo/redo, dirty save, undo/redo after dirty save, idempotent save,
  Quarto with the official extension, attributes/frontmatter/options PASS.
- Real WSL Ubuntu 22.04 processes and UNC configuration: Python/JS, Quarto,
  cancellation, overrides and idempotence PASS. R/Julia/SQL in WSL and a complete
  Remote WSL GUI session were not qualified.
- Production npm dependency audit: zero vulnerabilities.
- Review VSIX includes all transitive runtime dependencies. Prettier is now a
  runtime dependency because Markdown formatting needs it without another
  extension; CLI formatter libraries remain optional project dependencies.

During GUI testing the VS Code update mutex initially blocked startup. After
the user saved and closed VS Code, testing completed; no user documents were
closed or discarded by the agent.

## Reproduction

Prepare the Windows test fixture with
`scripts/prepare-embedded-tests.ps1 -WithJulia`, then `npm run test:embedded`.
Rscript and styler must already be installed; override its path using the
PPC_MS15_RSCRIPT environment variable when necessary. The fixture and packages
are under .runtime-tests, not the user's projects. JuliaFormatter is installed
only into the fixture's Julia environment.

`tests/embeddedHost.js` runs through VS Code's extension test entry point with
that fixture open. Use `scripts/test-embedded-host.ps1` for the isolated profile and actual Quarto
extension. Pass `-RuntimeRoot <extracted-vsix>/extension` to verify the packaged
runtime. Its result is .runtime-tests/ms15-host-result.json.

WSL integration uses PPC_MS15_WSL=1 and a prepared Linux fixture path in
.runtime-tests/ms15-wsl-root.txt. The Linux fixture requires its own Python
.venv with Ruff. Windows R/Julia package availability does not qualify WSL.

User acceptance is complete. On 9 December 2026 the user authorized installing
the SQLFluff compatibility preview into normal VS Code and committing/pushing
the PPC changes. SQLFluff is maintained as a separate patch and VSIX; PPC does
not modify other extensions automatically. Release-wide platform qualification
remains outside this milestone.



## Responsiveness follow-up

The user accepted functionality and reported approximately two seconds of save
latency. Formatting now uses up to three concurrent independent block jobs,
with edits sorted back into document order. Successful results are cached in
memory for 30 seconds; original and already formatted input share the result.
The cache is bounded to 128 entries with at most 32,000 characters per result.
Failures and missing tools are not cached. Source/configuration context and
ancestor configuration file timestamps/sizes invalidate results. Prettier
extension overrides are resolved before cache lookup. External runtime/library
upgrades may require expiry or a reload; the cache can also be disabled.

Measured in actual VS Code 1.149.1 on the five-language fixture: first formatting
2,306 ms, subsequent dirty save 286 ms. These are observed times, not a guarantee
for other hardware or cold R/Julia startup. Undo/redo after save still passed.
131 regression tests passed, including out-of-order completion, the three-job
limit, cache expiry/context invalidation and no caching of failed results.
