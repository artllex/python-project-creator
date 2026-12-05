# Jupyter

This is a compact quick reference for the configuration generated in this project.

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
