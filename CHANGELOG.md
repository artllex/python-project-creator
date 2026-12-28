# Changelog

## 0.9.1

- Restore the introductory presentation before technical instructions in English and Polish.
- Update Marketplace installation instructions and public preview wording.

## 0.9.0 - Public preview candidate

- Presets and grouped library selection, custom presets and package-list import.
- Separate execution environment, Python provider and library manager choices.
- uv, Poetry, PDM, Hatch and Conda project generation and additive updates.
- Project-scoped editor setup, save actions, tasks, debugging and embedded-code formatting.
- Python language defaults for new notebook cells, without replacing remote kernels.
- Databricks workspace-only setup, recent workspace URLs and deletion controls.
- Automatic retry of transient uv download failures and clearer error reporting.
- Creation confirmation in the newly opened VS Code project window.
- English and Polish documentation, MIT license and reproducible preview packaging.

### Known limitations

- Spark Connect requires a compatible external server; the current manual end-to-end server test remains incomplete.
- Databricks extension 3.3.0 can submit Python-script Serverless runs with client version 1 even when compute is set to v6. Notebook runs use a separate path. PPC does not patch the Databricks extension.
- Heavy AI/GPU combinations and all provider/platform combinations are not fully qualified.
- Local Jupyter kernel selection uses a capability-checked compatibility API that can change upstream.
