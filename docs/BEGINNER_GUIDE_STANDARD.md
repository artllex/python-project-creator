# Generated guide standard

Guides are for someone who has not used the selected tool before. A guide's
existence establishes topic coverage, not practical completeness.

## Required content

Explain the purpose in a few plain sentences, identify generated files, give a
first runnable example, say where to type it, state the expected result and
cover the common next action and failure. Link to the official documentation.
Use only a few useful headings; do not repeat a long tutorial in every guide.

Commands run from the project root. Explain the editor/terminal distinction,
manager CLI versus project environment, and shell-specific syntax where needed.
Explain placeholders before asking a beginner to replace them. Templates and
optional modules must not silently assume other capabilities were selected.

Network examples must name their prerequisites. Keep a server terminal running
when a second terminal uses its API. Supply offline checks for HTTP and SMTP.
Never send mail, upload distributions, create cloud resources or use credentials
as an implicit documentation test. Explain local expected warnings separately
from failures; do not suppress useful logs.

## Presentation

Use English headings and simple Markdown readable in the source editor.
Use short paragraphs, plain command lines and small code blocks. Avoid tables,
badges, nested decoration and visible ownership hashes in user guides.
Generated documentation covers only the selected template, managers and modules.
README.pl.md remains fully Polish; interface localization is a separate task.

## Ownership and refresh

The generated hashes live in .vscode/.python-project-creator-guides.json.
Refresh Project Guides and Add Modules can replace an unchanged, known generated
guide. Edited guides and unknown older versions are preserved and can require
manual reconciliation. The refresh command logs the preserved paths.
Exact matching previous shipped templates support a conservative first upgrade;
no heuristic strips manual notes to manufacture a match. CRLF/LF differences
alone do not count as a manual content change.

Retain the historical baseline resource when changing instructions. Future
edits should rely on recorded ownership instead of expanding a list of heuristic
legacy formats. Invalid state stops the file plan before project writes.
Legacy flat guides are migrated separately from current content generation.

## Validation

For functional changes, check generation and updates, edited/unknown guides,
idempotency, invalid metadata, links and resource inclusion in VSIX. Execute
the actual beginner code snippets against real project environments where
possible. Run a focused check after a relevant failure, not the full suite
after every sentence edit. Keep hosted services and GUI release checks distinct
from unit tests and local CLI results.
