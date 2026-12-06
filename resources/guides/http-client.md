# HTTP API client

httpx and tenacity provide a small GET-only JSON helper in http_client.py.
Import it from {{packageName}}.http_client. Calling get_json(url) performs I/O;
merely importing the module does not. Choose the remote URL explicitly.

## Behavior

The helper uses a 20-second timeout, at most three attempts and exponential
backoff. It retries transport failures and HTTP 5xx, not 4xx responses. Redirects
are disabled. It raises on unsuccessful status or invalid JSON.
Only idempotent GET is implemented: do not copy this retry policy blindly to
payments, email delivery or other side effects. Keep credentials outside code.

## Tests

Use httpx.MockTransport or mock the client to test responses, retry limits,
status handling and invalid JSON without contacting a public service.
See https://www.python-httpx.org/ and https://tenacity.readthedocs.io/.
