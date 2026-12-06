# MS-02 capabilities

Implemented for New Project and Add Modules to Current Project. These are optional
capabilities, independent of domain templates and development profiles. There are
13 modules in total; the two Spark variants cannot share one environment.

## Modules and generated files

- GitHub Actions: .github/workflows/ci.yml, using the exact Python pin and selected
  manager. Ruff lint/format, pytest and mypy run when selected. The Package
  template adds build and twine checks. No remote is required to generate files.
- PySpark Local: pyspark[sql]>=4,<5 and src/PACKAGE/spark_local.py. The example uses
  local[*], the current worker interpreter and an explicit SparkSession.stop().
- Spark Connect Client: pyspark-client>=4,<5 and src/PACKAGE/spark_connect.py.
  SPARK_REMOTE is required. There is no implicit cluster creation or local Java.
- REST API service: FastAPI/uvicorn, src/PACKAGE/api.py and
  tests/test_api_health.py. The /health endpoint returns {"status":"ok"}.
  pytest is included automatically, with httpx for TestClient.
- HTTP API client: httpx/tenacity and src/PACKAGE/http_client.py. GET-only JSON
  requests use a timeout, backoff and at most three attempts for transport errors
  or HTTP 5xx. HTTP 4xx responses are not retried.
- Email SMTP: src/PACKAGE/email_sender.py and .env.example with empty credentials.
  Standard-library SMTP_SSL or STARTTLS verifies certificates. Importing the
  module never sends mail; sending is explicit and is not retried automatically.

All six have a generated guide in docs/guides/capabilities and entries in its
category index. Existing project guides remain grouped by category. The README
structure describes .github and .env.example only when those items exist.

## Java and Spark compatibility

This Spark adapter accepts Python 3.11+ and Java 17 or 21 for local Spark 4.x.
Java discovery checks the target Windows or WSL environment, including JAVA_HOME
and PATH. A stale JAVA_HOME can fall back to a valid installed runtime. The
verified home is added to the appropriate VS Code terminal environment.

Missing or incompatible Java offers Install Java / Create files only / Cancel.
Installation requires that explicit choice: Microsoft OpenJDK 17 through winget
on Windows, or openjdk-17-jdk-headless through apt in Debian/Ubuntu WSL. Other WSL
distributions need manual installation. No Java installation was performed during
this validation. Files only skips project-package installation; creating the
Python environment and manager lock can still happen.

Both Spark packages expose pyspark. The graph and manifest reject a conflicting
selection; Add Modules hides the opposite installed variant. Existing raw Spark
dependencies are detected, and conflicting dependency additions stop before files
are committed. Align a Connect client version with the server policy yourself;
existing manual dependency constraints take precedence.

## Preserve manual work

Existing Python examples and tests are never overwritten. .env.example receives
only missing keys, retaining values, comments, whitespace and export prefixes.
Real .env files are excluded from Git; the empty example can be tracked.

Generated CI has a content hash. Add Modules updates its checks only while the
workflow still matches that hash. Manual changes take precedence, including an
unrelated existing ci.yml. Maintain subsequent checks yourself after editing it.
Other workflow files are left untouched. Repeated additions are idempotent and
retain the original exact Python patch. The existing file-plan rollback and
concurrent-edit checks also cover the new files during Add Modules.

## CI behavior

Virtualenv managers use uv for portable Python and manager bootstrap in GitHub;
Conda owns its own interpreter and uses Miniforge without uv. CI supports uv,
Poetry, PDM, Hatch and Conda. uv/Poetry/PDM require their lockfiles. Hatch requires
pylock.toml, which files only deliberately defers. Conda resolves environment.yml
on Linux; its platform-specific installed snapshots are not portable lockfiles.

The workflow has contents:read permission and never uploads distributions or
creates credentials. Action references are pinned to reviewed upstream commits.
Local executable paths cannot be reused on a hosted runner. A Python pin missing
from the runner's selected catalogue fails instead of silently changing Python.
The creator does not publish a repository, push commits or dispatch workflows.

## Validation

Validation records are in .runtime-tests/ms02-*.json and corresponding logs.
The test harness creates disposable projects outside the repository source tree.

- 77/77 Node regression tests and TypeScript compilation passed.
- Actual VS Code 1.149.0 extension host passed: activation, QuickPick events,
  five manager file-generation paths, compatible module addition, manual JSONC,
  idempotence, WSL UNC and Remote WSL URI handling.
- Windows uv, Poetry, PDM, Hatch and Conda: create Minimal, add the new modules,
  synchronize packages, health endpoint, HTTP retry boundaries, SMTP TLS mocks,
  pytest, Ruff lint/format and mypy passed.
- WSL Ubuntu-22.04 uv: the same new-module path with Spark Connect passed.
- Windows PySpark Local: real Java 17.0.21, Spark 4.3.0 and range(5).show() passed.
- Real Spark Connect: a separate client environment connected to a loopback
  Spark 4.3.0 server, executed the generated range(5).show() and stopped its session.
- Conda initially exposed Ruff scanning .conda without Git. Generated Ruff now
  excludes .conda explicitly; the regression and resumed runtime checks passed.
- Packaging supports UTF-8 without BOM in both Windows PowerShell 5 and pwsh.
  A local review VSIX includes all module definitions, examples and guides.
  Its isolated installation passed the same real VS Code host checks.

The SMTP tests use mocked connections and send no messages. A real external mail
server, organization Spark server and hosted GitHub Actions run are separate
deployment checks. No external recipients, paid compute or publication were used.
Java is absent in this WSL distribution, so local Spark execution there was not
claimed. Java consent/cancel/files-only behavior is covered by regression tests.

## Reproduce

Run npm run verify for compilation and regression checks.

Run npm run test:ms02 for the default Windows uv project; set PPC_MANAGER to
poetry, pdm, hatch or conda, PPC_WSL to Ubuntu-22.04, or PPC_SPARK to pyspark-local
for other cases. Configure installed tool paths in the harness for your machine.
The opt-in integration harness installs the declared project dependencies; its
Conda case allows PyPI fallback. Unexpected missing-manager/Java install prompts
fail the test instead of silently installing system tools.

The loopback test uses two generated disposable projects:

python tests/spark-connect.integration.py --server-project PATH --client-project PATH

The server project needs PySpark Local, and the client project needs Spark Connect
with the same Spark version. It binds only to 127.0.0.1 and shuts down its owned
server process tree after testing the generated client's main function.

## Primary references

- [Apache Spark installation and dependencies](https://spark.apache.org/docs/latest/api/python/getting_started/install.html)
- [Spark Connect](https://spark.apache.org/docs/latest/spark-connect-overview.html)
- [FastAPI testing](https://fastapi.tiangolo.com/tutorial/testing/)
- [Python SMTP](https://docs.python.org/3/library/smtplib.html)
- [HTTPX](https://www.python-httpx.org/)
- [Tenacity](https://tenacity.readthedocs.io/)
- [uv in GitHub Actions](https://docs.astral.sh/uv/guides/integration/github/)
- [Miniforge in setup-miniconda](https://github.com/conda-incubator/setup-miniconda)

## Review state

Work is on feat/ms02-capabilities; the stabilization branch and v0.8.0 baseline
remain in place. The extension version stays 0.8.1 for this private review build;
MS-02 implementation does not publish or tag a v0.9 release. Full release-wide
GUI checks remain in MS-04. External SSH and cloud/Databricks integration remain
in MS-10; the generic Spark Connect client is shared with that future work.

## GUI trust transition follow-up

Manual tests exposed an interpreter-selection gap after granting Workspace Trust.
The extension can activate in Restricted Mode in a Development Host; the old
one-shot selection returned early and did not listen for trust being granted.
Selection now also runs on onDidGrantWorkspaceTrust, resolves the managed
interpreter before assigning it and preserves unrelated manual selections.
This transition has a regression test; absence of the initial Python notification
still requires the user's next Restricted-to-Trusted GUI run. Trust checks stay
enabled. The API/HTTP/SMTP project and pre-commit passed manual tests; Spark Local
printed 0–4, with Windows Hadoop/process teardown warnings remaining separate.

## Native Windows Spark lifecycle follow-up

CMD tracing isolated the startup path warning to find-spark-home.cmd using
PYSPARK_PYTHON without quotes. Setting SPARK_HOME alone did not fix that branch.
The standalone Windows example now prepends the current interpreter directory
to PATH and uses python.exe for the CMD launcher; SparkConf retains the full
worker executable. The environment is changed only in this Python process.

PySpark registers an asynchronous taskkill callback at exit. An earlier atexit
handler now waits for the owned gateway process after that callback launches,
avoiding the Python-exit/process-tree race. It neither patches site-packages nor
suppresses taskkill output; a cleanup timeout remains an error. This uses the
Spark 4.x gateway launcher and explicit SparkContext constructor for a single
standalone session. Do not copy it unchanged into embedded/multi-session apps.

Real Windows tests in a path containing spaces produced rows 0–4 and executed
Python workers, without the path error or ERROR process-termination messages.
Hadoop native/winutils and incubator-module warnings remain visible. Successful
termination can print SUCCESS lines, consistent with PySpark's own cleanup.

## Interpreter assignment through the active environment backend

The trust event alone did not eliminate the recurring diagnostic. With Python
Environments active, the legacy Python path setter could update a path before
the owning environment backend had a project assignment. The new path uses
Python Environments resolveEnvironment / setEnvironment / getEnvironment,
confirms the selected environment ID and avoids redundant writes. Missing
discovery gets one awaited refresh, not a timer or unbounded retry. Legacy
selection remains available when the modern API is not active. Unrelated manual
interpreter selections and Workspace Trust checks remain respected.

Startup also activates on the creator manifest, and overlapping automatic
startup/trust selection is coalesced. The official API package is a type-only
development dependency; no runtime dependency or VS Code minimum was added.

78 regression tests pass. A real VS Code 1.149.0 host with Python Environments
1.46.0 confirmed the project assignment with zero legacy setter calls and no
"No Python environment is set" diagnostic in its fresh-profile Python log.
That automated profile has trust disabled only inside the disposable test
profile; it does not exercise the trust dialog or change normal user settings.
The next manual Restricted-to-Trusted run remains the final GUI confirmation.

## Reproduced trust-popup fix

Earlier fresh-profile checks were insufficient: Python's environment experiment
was off by default even though its separate API could be invoked. A native UI
test now explicitly enables python.useEnvironmentsExtension and starts untrusted.
It grants trust through the actual button and watches the notification text.
No manual Use Project Interpreter command is executed during this test.

The positive control reproduced the invalid-interpreter toast with the generated
python.defaultInterpreterPath. Removing that startup path prevented the warning,
but initially exposed an incorrect fallback to global Python. Windows generation
now omits that early path: the creator assigns and verifies the project through
the owning backend after extension registration becomes available. The assigned
environment ID is retained to preserve later manual choices. WSL keeps its
portable interpreter setting, since its selection is handled by the remote host.
Explicit unrelated manual interpreter configuration is not deleted or replaced.

The real positive control observed the toast; the fixed run did not, and selected
the project .venv rather than global Python. Temporary info-level discovery
messages may still appear while detection is in progress; these are not the
invalid-interpreter warning. Trust remains enabled during these GUI checks.
