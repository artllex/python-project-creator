# GitHub Actions

Continuous integration (CI) runs checks automatically when code changes.
This module creates .github/workflows/ci.yml. It checks the tools selected
for this project: Ruff lint/format, pytest and mypy as applicable.
Package projects also build a distribution and run twine check, without uploading.

## First run

Creating this file does not require a GitHub repository. To execute it on
GitHub, create or use a repository where you have permission to push.
Review the project files and secrets before uploading anything.

1. Commit the workflow, source, pyproject.toml and your manager's lock/specification.
2. Push the commit to that GitHub repository using your normal Git workflow.
3. Open the repository on GitHub and select Actions.
4. Open the CI run for your commit, then the checks job.
5. Expand an individual step to read its output.

Expected result: all selected steps have a green check. A red result means
at least one step failed. Read the first failed step, fix the problem locally
and push a new commit. Actions may require enabling or approval under your
organization's policy. The creator never pushes or enables Actions for you.

## Before pushing

Run the relevant checks locally using the development guides. CI runs on
Ubuntu, so a Windows-only path or dependency may still fail there.
The workflow uses the exact Python patch recorded in .python-version.
uv, Poetry, PDM and Hatch use their recorded locks. Hatch files-only projects
need a lock before CI can synchronize. Conda uses environment.yml as a portable
specification; its platform-specific installed snapshot is not a Linux lock.

## Change the checks

Adding a module can refresh an unchanged creator-generated workflow.
If you edit ci.yml, your version is preserved; maintain its steps yourself.
No remote URL is required merely to create or update this file.
The workflow requests contents: read and does not publish packages or send mail.
Do not put passwords, API keys or SMTP credentials in the workflow.

## If something fails

- No run appears: check that the workflow was committed and Actions is allowed.
- Lock mismatch: intentionally update the local lock and commit it with the change.
- Dependency installation fails only in CI: check Linux compatibility and
  the failed step's resolver output rather than removing the lock check.

## Learn more

https://docs.github.com/en/actions/get-started/understand-github-actions
