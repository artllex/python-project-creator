# Generative AI

## Setup

This preset selects torch, transformers, diffusers, accelerate, safetensors, datasets, huggingface-hub. Step 3 lets you change libraries; capabilities
provide provider SDKs, AI frameworks, data access, charts and distribution tools.
Install the project with your selected manager before running code.

No model weights, datasets, training jobs or API requests start at creation.
The optional short example is off by default. Keep reusable logic in src and
experiments in notebooks only if Jupyter was selected. Read project/libraries.md
from the guide index for library roles and capability instructions.

CPU is the starting choice. GPU support depends on framework, Python, driver and
Windows/WSL. Keras needs an explicitly chosen backend. Provider keys belong in
terminal variables or an untracked .env, never committed files. No API provider
is assumed by this preset. SDK installation alone does not configure an account.
