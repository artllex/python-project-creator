# Deep Learning

## Starting selection

This preset selects NumPy and TensorBoard. Choose PyTorch, TensorFlow, Keras or
JAX in Step 3; it does not install every framework together. Selecting Keras asks
for its backend. CPU/CUDA choices depend on the selected framework and platform.
The creator starts no training and downloads no model.

## First check

After installation, run your manager's Python command with `-c "import numpy; print(numpy.array([10,20,12]).sum())"`.
Expected output: `42`. This verifies the numerical starter, not GPU availability.
Build/publish tools, data access, charts and API providers are separate capabilities.

[PyTorch](https://pytorch.org/get-started/locally/) and
[Keras](https://keras.io/getting_started/) describe framework setup.
