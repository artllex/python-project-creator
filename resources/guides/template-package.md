# Package

This template adds build and twine for producing and checking distributions.
The Python import package is src/{{packageName}}; its distribution name and
version live in pyproject.toml. The selected manager determines the build backend.

## Build locally

Install the project's declared dependencies first, using the manager guide.
Run from the directory containing pyproject.toml:

{{run}} python -m build
{{run}} python -m twine check dist/*

The build produces a source distribution and a wheel in dist/. Inspect both:
include required source files, README and license; exclude secrets and private data.
Do not assume local build success proves the installed wheel works: install it
into a separate clean environment and check import {{packageName}} there.

## Version and release

Update project.version deliberately and rebuild. Before uploading, use a fresh
dist directory or explicitly name the new artifacts; avoid uploading stale files.
The creator does not infer a license or author identity.

## Optional TestPyPI upload

This sends files to an external service. Run it only when you intend to upload
and have reviewed package metadata, contents and the target account:

{{run}} python -m twine upload --repository testpypi dist/*

Use the service's supported credential storage or interactive token prompt.
Never put tokens in pyproject.toml, README or the creator manifest. TestPyPI and
PyPI have separate accounts and indexes; dependencies may be unavailable on
TestPyPI. Production publication is a separate explicit release action and is
never performed by the creator.

A successful twine check reports PASSED for each distribution. A failure
requires reviewing its metadata error before considering an upload.
See https://packaging.python.org/en/latest/tutorials/packaging-projects/.
