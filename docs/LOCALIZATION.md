# Language support

## Documentation

README.md is the primary English introduction. README.pl.md is the Polish
version, with Polish headings and explanatory text. Product names and the
current English command labels are retained as identifiers users can find.
The files link to one another; translated README files do not themselves
translate the interface or provide automatic language selection.

Generated Python project documentation currently has English headings with
some Polish explanations. README.pl.md's Polish-heading rule applies to the
Polish extension description; it does not change generated project documents.

## Interface

VS Code supports extension localization. Static manifest strings can be
extracted into package.nls.json and package.nls.pl.json. Dynamic wizard strings
can use vscode.l10n.t with translation bundles. The current wizard still uses
English literals; translating all its dialogs is a separate implementation task.

English remains the primary interface language for now. A complete Polish
interface should translate headings, descriptions, prompts, actions and errors
consistently, while retaining executable commands and package identifiers.

Official references:

https://github.com/microsoft/vscode-l10n
https://code.visualstudio.com/api/references/extension-manifest
