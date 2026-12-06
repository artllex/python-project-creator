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
