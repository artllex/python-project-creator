# uv download recovery

The observed virtualenv timeout motivated child-process network defaults for uv Python installation and project lock/sync: read 120 s, connect 30 s, request retries 3 unless overridden by user settings. Windows timeout aliases and WSL shell defaults preserve existing values. There is no TLS bypass, alternate package source, package removal or global environment change.

Transient network failures trigger one automatic operation retry. Persistent failure offers Retry download / Stop inside VS Code, retaining files and package cache. Application commands and hooks are never replayed by this policy. Cancellation, certificates, authentication errors, missing executables and dependency conflicts do not trigger recovery.

Unit tests cover bounded retry, user retry/stop, timeout aliases, cancellation and permanent failures. Windows integration uses real uv, an isolated environment, a local HTTP wheel server and a forced first-read timeout (UV_HTTP_TIMEOUT=1, UV_HTTP_RETRIES=0 only in the test process). The normal project environment code recovers automatically and imports the installed fixture with result 42. This is controlled fault injection, not a guarantee of public network availability or WSL runtime qualification.

Run with PPC_TEST_PYTHON pointing to an existing interpreter: node tests/download-recovery.integration.js.
