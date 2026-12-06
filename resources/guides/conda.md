# Conda

Conda manages both Python and packages in this project's .conda environment.
It can install native libraries as well as Python packages. It is not combined
with a separate Python or project manager in this creator.
environment.yml is the desired package specification, using conda-forge.

## First check

Open Terminal > New Terminal at the root containing pyproject.toml.
If conda is not recognized, follow
[Tool command not found](../project/vscode.md#tool-command-not-found).

conda env update --prefix .conda --file environment.yml
conda run --no-capture-output --prefix .conda python -m pip install --no-deps --editable .
conda run --no-capture-output --prefix .conda python --version

Expected result: the exact project Python version. conda run uses the project
environment without needing conda activate. --prefix .conda selects this folder,
not a globally named environment. The editable step installs your own package;
--no-deps leaves dependency management to Conda.

## Add or change packages

Use Add Modules for supported capabilities and tools. For a manual native
package, add its requirement to the existing dependencies list in environment.yml,
then run the update command above. Preserve existing constraints and Python pin.
If your application imports the Python library, also declare its requirement
in project.dependencies in pyproject.toml so built packages describe it correctly.
Operating-system/native-only libraries belong in environment.yml. Editing that
file alone does not update Python package metadata.
The creator requests approval before putting requirements unavailable natively,
or requiring PyPI extras/markers, in the pip subsection. Do not install PyPI
copies blindly over native Conda packages.

## Reproduce the environment

Commit environment.yml and the platform-specific installed snapshot
environment/conda-explicit.txt. The snapshot describes installed native packages
on the current platform; it is not a universal Windows/Linux lock.
environment/pip-snapshot.txt is a diagnostic inventory, not a list to replay
over native Conda packages. PYTHONNOUSERSITE=1 isolates user-site packages.
Do not commit .conda or credentials.

Files-only creates Python and pip but skips declared project packages.
Its snapshot does not claim to lock the skipped specification. Finish setup
with the commands above. Manual changes later do not automatically refresh
creator-generated snapshots; treat them as records of the last creator run.

## If something fails

- Conda not found: select the distribution's executable, such as
  Scripts/conda.exe on Windows, or use its full path in the terminal.
- Packages not found: check channel availability and whether pip is appropriate.
- Add Modules never runs conda update python; reconcile intentional version
  changes before adding modules.

## Learn more

https://docs.conda.io/projects/conda/en/latest/user-guide/getting-started.html
