# AI libraries, capabilities and package-list import

Implementation: Step 3 now includes deep learning (PyTorch, TensorFlow, Keras,
JAX), generative AI libraries, LLM application utilities and H2O AutoML.
New presets: Deep Learning PyTorch, Deep Learning Keras, Generative AI,
LLM Application. Keras asks for its backend. PyTorch CPU/CUDA source is resolved
against the chosen Python ABI/platform using official index links; TensorFlow
CUDA is restricted to Linux/WSL. Existing source/constraints are preserved on
additive updates. Driver installation, API calls and model downloads are excluded.

Data access/file formats, visualisation and build/publish tools moved into
capabilities. Providers: OpenAI, Gemini, Anthropic, Azure OpenAI. Application
frameworks: LangChain, LangGraph, LlamaIndex. Matching provider adapters are
conditional. Provider placeholders in `.env.example` contain no credentials.

Step 3 toolbar: **+** edits additional requirements; **folder** loads UTF-8
text (`.txt`/`.in`) or a JSON array. Imported contents are reviewed before applying.
Support includes extras, version bounds, comments, canonical deduplication and
combining repeated bounds. URLs, paths, markers and pip directives are rejected.
Limits: 256 KiB / 200 entries. The original picker stays alive across nested
entry/import/cancel. Choices are recorded in the manifest and restored.

User instructions are generated in `docs/guides/project/libraries.md`, with
separate guides for every capability and AI preset.

## Verification

- 155 automated regression tests PASS, including import parsing/injection
  rejection, nested picker lifecycle, backend selection/cancellation, official
  wheel source/ABI matching, provider adapters and five-manager file generation,
  persistence, version precedence and preservation of user edits.
- Real VS Code 1.150.0 package-picker host PASS: collapsed defaults, preselection,
  cross-group edits, partial state, accept/cancel and both toolbar buttons.
- Ordinary Add Modules remains additive, and older capability-backed library IDs
  are migrated to capability identities when extending a recorded project.
- Full legacy extension-host check and real CPU installation: see the appended
  results below. Do not infer GPU or every framework/manager runtime qualification
  from generation tests. GPU hardware execution and paid API requests are untested.

## Practical limits

Additional requirements are runtime dependencies. Existing explicit constraints
are never overwritten by an update. Edit the existing dependency file to change
a constraint, then refresh its lock with the selected manager.

For user-pinned PyTorch packages, the manager's configured package index applies;
automatic CPU/CUDA wheel selection is skipped. Automatic direct wheel references
are tied to the selected OS/Python ABI. Separate environments should be used for
another target. The resolver reports unavailable wheels rather than falling back
to an arbitrary distribution. Certificate verification remains enabled; supported
Node runtimes include OS trust roots when fetching official wheel indexes.

Keras backend settings apply to generated VS Code terminals/tasks/debug sessions.
An external shell or notebook must set `KERAS_BACKEND` before its first Keras
import (restart an existing kernel). `.env.example` is not loaded implicitly.

H2O's Java check does not start a cluster. Package compatibility is resolved by
the project manager; selecting multiple AutoML engines can cause constraints to
conflict. New APIs/frameworks have no generated wide examples or automatic calls.

Reference: [Keras backend configuration](https://keras.io/getting_started/).

## Full host result

Full legacy extension-host suite PASS on VS Code 1.150.0, including compatible
capability generation, editor tasks/debugging, manual JSONC preservation,
idempotence, Windows files and WSL/Remote URI handling. Earlier runs had
intermittent native selection-echo timing failures; the complete subsequent run
passed. This does not replace manual use of the new import dialogs.

## CPU runtime result

PASS on Windows / Python 3.12.13 in a generated uv project:
- official CPU wheel resolution/cache and actual PyTorch installation;
- generated package builds with Hatchling (conditional allow-direct-references);
- PyTorch tensor sum 42, CPU distribution, Keras backend torch;
- Polars aggregation 42, OpenAI SDK import without any request, lock check.

The full 156-package provider/framework matrix resolved, but downloading
`regex==2026.12.8` from files.pythonhosted.org timed out after retries.
Full LlamaIndex/LangChain/provider import qualification remains outstanding;
this is distinct from passing generation/adapter-selection tests. The core
58-package case subsequently installed and ran successfully. No GPU, paid API,
TensorFlow/JAX execution or H2O cluster run is claimed.

## Manual acceptance

1. Choose any preset; confirm Step 3 groups start collapsed and show selected names.
2. Use + to enter `requests, rich>=13, numpy>=1.26,<3`; cancel once and reopen.
3. Import a text list or JSON string array; review it before confirming.
4. Check preset recommendations in capabilities; deselect any unwanted items.
5. Generate a project and inspect pyproject.toml and the creator manifest.
   Reopen Change Template and Libraries and confirm the extra list is restored.

Review package: `.runtime-tests/python-project-creator-ai-import.vsix`.
