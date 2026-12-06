# Quarto

Quarto turns a text document with Python code into a shareable HTML report.
A .qmd file is the editable source; _output/ contains the rendered result.
Open Terminal > New Terminal at the project root before the commands below.

Quarto configuration is stored in `_quarto.yml`. The starter report is
`reports/index.qmd`, and rendered output is written to `_output/`.

## Preview while editing

```bash
quarto preview
```

## Render the whole project or one document

```bash
quarto render
quarto render reports/index.qmd
```

## Check the Python/Jupyter integration

```bash
quarto check jupyter
```

If Quarto uses the wrong Python executable, verify `QUARTO_PYTHON` in the
integrated terminal and confirm that `.vscode/settings.json` points to the
project's `{{environmentFolder}}`.

## Files only and missing CLI

Quarto is a separate application; installing Python libraries does not install
its CLI. If you chose Create files only, the configuration and starter report
exist but rendering needs Quarto. Follow the official installation instructions
at https://quarto.org/docs/get-started/ and check quarto --version in the target
Windows or WSL environment. The two installations are independent.

When project libraries were skipped, install them using the manager guide first.
QUARTO_PYTHON must point at this project's Python, not another environment.

## First report

Run quarto preview, wait for the local URL and open it in your browser.
Edit reports/index.qmd and save: preview refreshes the report.
Keep the terminal running while previewing; stop with Ctrl+C.
quarto render finishes after writing output; open the HTML file under _output/.

If a library is missing, install project packages using the manager guide.
If Python is wrong, open a fresh integrated terminal after reviewing
QUARTO_PYTHON. It must name the executable inside {{environmentFolder}}.
Rendering executes Python cells: run documents only when you trust their code.

## Learn more

https://quarto.org/docs/get-started/
