# AutoML

This preset selects PyCaret and its supporting data-analysis libraries. AutoML
automates parts of model comparison; it does not define a prediction target,
validate your data or guarantee useful predictions. No training runs at creation.

Use Python 3.11 for the supported PyCaret 3.x line. Its constraints affect NumPy,
pandas and SciPy, so keep AutoML separate from a current Bayesian Marketing stack.
Review the resolver output before adding other packages; do not remove manual
constraints or change Python just to force an installation.

The next wizard step lists all libraries by application. Uncheck tools you do not
need or add packages from other groups. Read ../project/creator.md for the preset
and library-selection workflow and your selected environment manager guide from the guide index.

Optional examples remain off by default. The preset does not download datasets,
run training or contact a model service.
