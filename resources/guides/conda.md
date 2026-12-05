# Conda

Run these commands from the directory containing pyproject.toml.

## Install and run

conda env update --prefix .conda --file environment.yml
conda run --no-capture-output --prefix .conda python --version

## Add packages

Use Add Modules for supported modules. For manual native dependencies, edit
environment.yml and update the environment. The creator preserves existing
constraints. Native packages use the conda-forge channel. Requirements missing
there, including PyPI-specific extras or markers, need explicit approval for
the pip subsection. Do not put database passwords in this file.

## Python and environment

Conda owns Python and the .conda environment. PYTHONNOUSERSITE=1 isolates user-site packages.
The creator installs the project itself through pip with --no-deps, after
Conda has installed the selected dependencies.

## Reproduction

Commit environment.yml and the platform-specific installed snapshot
environment/conda-explicit.txt. This explicit file describes native installed
packages for the current platform, not a universal cross-platform lock.
environment/pip-snapshot.txt is a diagnostic inventory, including packages
visible to pip; do not replay it over native Conda packages blindly.

Files-only creates Python and pip but skips declared project packages. In that
case the installed snapshot does not claim to lock the uninstalled specification.
To install packages later, update from environment.yml, then run:

conda run --no-capture-output --prefix .conda python -m pip install --no-deps --editable .

Never run conda update python as part of Add Modules. The exact manifest pin
is retained; reconcile intentional Python changes before adding modules.
