# Jupyter

A notebook combines executable Python cells, their results and explanatory text.
JupyterLab is the browser interface; a kernel is the Python process running cells.

The project includes JupyterLab, an IPython kernel and a `notebooks/` directory.

## Start JupyterLab

```bash
{{run}} jupyter lab
```

## Inspect available kernels

```bash
{{run}} jupyter kernelspec list
```

## Confirm the kernel environment

Run this in a notebook cell:

```python
import sys

print(sys.executable)
print(sys.version)
```

The executable should point into the project's `{{environmentFolder}}`. In VS Code, use the
kernel selector in the notebook toolbar if another interpreter is active.

## First notebook

Open Terminal > New Terminal at the project root and start JupyterLab with the
command above. Keep that terminal running. Open the local URL it prints; its
token is private. In JupyterLab, open notebooks/, choose Python 3 in the
Launcher and save the notebook as first.ipynb. Type print("Hello") in a cell
and press Shift+Enter. Expected result: Hello below the cell.

In VS Code, create a notebook file under notebooks/, choose the project kernel
at the top right and run the cell using its play button. Run the environment
check above in another cell; sys.executable should belong to this project.
Save your notebook with Ctrl+S. To stop JupyterLab, press Ctrl+C in its terminal
and confirm shutdown if asked.

## If something fails

If a library imports in the terminal but not in a notebook, select the project
kernel and restart it. For command not found or skipped packages, see the
manager guide. Notebook outputs can contain private data: review before Git.

## Learn more

https://jupyterlab.readthedocs.io/en/stable/user/notebook.html


## Project Python and new notebook cells

A Jupyter project includes notebooks/start.ipynb with Python language/kernel
metadata. Open it or create a notebook inside the project. Python Project Creator
uses the project environment for an unassigned local Python notebook and changes
unassigned Plain Text code cells to Python. Selecting the kernel does not execute
cells or start your code. Press Run All only when you want to execute it.

The creator uses Python's environment API to resolve the exact project executable,
then Jupyter's environment-selection compatibility export. It does not enumerate
or execute kernels through the restricted Jupyter Kernel API. If the selection
export is unavailable in a later Jupyter version, Output > Python Project Creator
explains the fallback: Select Kernel > Python Environments > the project {{environmentFolder}}.
Python cell language and automatic kernel selection are separate.

Existing non-Python notebooks, explicit interpreter provenance, custom kernel
names and Databricks projects are preserved. After initial automatic assignment,
changing the kernel manually remains possible. To opt out entirely, set
pythonProjectCreator.notebookAutoSetup to false in workspace settings.
The creator must be installed/running in the window; without it, notebook metadata
still identifies Python, but VS Code/Jupyter handles kernel selection itself.

For WSL use Remote WSL. A Windows window opened on a WSL UNC folder cannot select
its Linux kernel automatically. Remote-backend acceptance is separate from the
local Windows test. Packages must be installed, including ipykernel, before Run.

