# Quarto

This is a compact quick reference for the configuration generated in this project.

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
