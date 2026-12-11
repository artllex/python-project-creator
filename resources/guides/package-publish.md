# Check and publish distributions

## Setup

Check distribution metadata; upload only when explicitly requested.

Install the declared packages using your selected project manager guide.
Run commands from the project root containing pyproject.toml.

These packages belong to dependency-groups.dev, not application runtime
dependencies. Building/checking and publishing are different operations; the
creator never uploads a distribution. Inspect the distribution and metadata first.

Selecting this capability does not execute application code.

## Reference

[Package documentation](https://pypi.org/project/twine/).
