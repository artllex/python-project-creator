# LlamaIndex

## Setup

Core document and retrieval framework, with provider integrations selected separately.

Install the declared packages using your selected project manager guide.
Run commands from the project root containing pyproject.toml.

Only llama-index-core is selected, not the broad meta-package. Chosen OpenAI,
Gemini or Anthropic capabilities add their supported model adapter. Azure OpenAI
uses its separate adapter. Data connectors and vector stores remain explicit
application choices; no document indexing or network calls run at creation.

Selecting this capability does not execute application code.

## Reference

[Package documentation](https://pypi.org/project/llama-index-core/).
