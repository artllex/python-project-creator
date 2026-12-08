# Databricks Serverless package fix

Verified on the user's Free Edition workspace, 2026-12-07.

Direct Workspace source imports failed with OSError(5), including explicit reads of
__init__.py and databricks_example.py. The same bytes in an ordinary folder also
failed intermittently. Environment version 2 did not eliminate source import errors.
No universal Databricks platform root cause is claimed.

A built Python wheel installed into the notebook environment succeeded. Installation
from the original hidden .bundle location failed; installation from an ordinary
personal workspace folder succeeded. New starter bundles therefore use
/Workspace/Users/${workspace.current_user.userName}/python-projects/${bundle.name}/${bundle.target}
and include wheels/*.whl in sync. Existing company bundles are still preserved.

The notebook uses src locally and notebook-scoped pip install --no-deps
--force-reinstall of exactly one project wheel remotely. Remote dependencies remain
an explicit environment responsibility; this sample uses only stdlib. Users build
the wheel with their project manager after source changes; commands are in the guide.
This adds a deliberate build step rather than pretending source sync installs packages.

Actual full corrected notebook check: run 820226066930405, task 499372213914557,
SUCCESS: Total 42, module loaded from serverless Python 3.11 site-packages.
Earlier independent wheel environment and notebook pip tests also passed.
98/98 Node regressions and formatting passed. Local corrected notebook cell and two
unit tests passed. Bundle validate succeeded with only unmatched optional exclude
pattern warnings; full sync included the wheel. The user's diagnostic notebook was
backed up in chat work/databricks-before-wheel.ipynb. Generated guides refreshed
with ownership/edit protection. The user GUI run after reloading remains to confirm.

No existing company infrastructure or paid compute was created. Temporary one-time
runs and ppc-isolated-check diagnostic files remain as evidence in the user's test
workspace. A failed initial install run was cancelled; final runs terminated.
