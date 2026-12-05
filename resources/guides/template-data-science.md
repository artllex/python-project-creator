# Data Science

The template declares pandas, NumPy, SciPy, PyArrow, openpyxl, Matplotlib,
Seaborn, Plotly and statsmodels. Installing dependencies makes them available;
the template does not generate a complete analysis.

## Data workflow

- data/raw/: original inputs. Keep an unchanged copy.
- data/interim/: intermediate transformations.
- data/processed/: cleaned data ready for analysis.
- src/{{packageName}}/: reusable loading and transformation code.

Run commands from the project root so relative data paths resolve consistently.
Data directories are not automatically excluded from Git. Check size, privacy
and licensing before committing datasets.

## First analysis

Place a CSV with a numeric amount column in data/raw/example.csv.
Create src/analyse.py:

import pandas as pd

data = pd.read_csv("data/raw/example.csv")
print(data["amount"].describe())
data.to_parquet("data/processed/example.parquet", index=False)

Run:

{{run}} python src/analyse.py

## Optional notebooks and reports

Jupyter, Quarto and SQLAlchemy are optional selections. Their guides are
included only when selected. Keep reusable logic in src, and notebooks for
exploration. Do not put database credentials in notebooks or tracked files.
