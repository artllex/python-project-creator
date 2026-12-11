# Machine Learning

This preset selects NumPy, pandas, SciPy, scikit-learn, XGBoost, LightGBM,
CatBoost, Optuna, SHAP and MLflow. See data-science.md for data layout. PyCaret belongs
to the separate AutoML preset/group. Python 3.11 is the default recommendation;
check package compatibility before choosing another minor version.
A model or training pipeline is not generated.

Open Terminal > New Terminal at the project root containing pyproject.toml.
Install dependencies using your manager guide before running examples.

## First model

Create src/train_demo.py:

```python
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split

X, y = load_iris(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)
model = LogisticRegression(max_iter=300)
model.fit(X_train, y_train)
print(model.score(X_test, y_test))
```

Run:

{{run}} python src/train_demo.py

## Develop an experiment

Split data before fitting preprocessing. Fit transformations only on training
data and keep an untouched test set. Record seeds, input versions and metrics.
Use models/ for saved models; decide which artifacts belong in Git separately.
Only load serialized models from trusted sources.

## Installation issues

These libraries can impose conflicting version constraints or native-library
requirements. Read the resolver error and check the Python version; do not
force incompatible packages or upgrade the project's Python pin during Add Modules.

## Windows paths

Keep the project path short. Deeply nested folders can exceed the Windows
DLL loader path limit even when package installation succeeds. If imports
report that a filename is too long, create a fresh project at a shorter path.
If you add PyCaret from AutoML, the catalog uses >=3.3.2,<4 to avoid obsolete
releases depending on the deprecated sklearn distribution. Its constraints may
require older versions of the numerical libraries.

Expected result: a numeric test score between 0 and 1. Its exact value can vary
with library versions. The small demonstration is not evidence that a real
model is ready for production. See https://scikit-learn.org/stable/getting_started.html.
