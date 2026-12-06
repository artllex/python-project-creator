# HTTP API client

Use this module to read JSON from an HTTP API: for example, a list of products.
It adds httpx and tenacity, plus src/{{packageName}}/http_client.py.
Importing the helper makes no request. Calling get_json(url) does.

## First request

Open Terminal > New Terminal in VS Code. Run commands from the project root,
the folder containing pyproject.toml. Install dependencies using your manager
guide first if you chose files only.

If the REST API module is selected, keep its server running in one terminal.
In a second terminal, run:

{{run}} python -c "from {{packageName}}.http_client import get_json; print(get_json('http://127.0.0.1:8000/health'))"

Expected result: {'status': 'ok'}. Without the REST module, supply the URL of an
API you are allowed to call that returns JSON. An arbitrary web page may return
HTML instead and cannot be read with this helper.

## Use it in your code

Create src/read_api.py:

```python
from {{packageName}}.http_client import get_json

data = get_json("http://127.0.0.1:8000/health")
print(data)
```

Run: {{run}} python src/read_api.py

## Safe local check

To check the helper without any network request, create src/check_http.py:

```python
from unittest.mock import patch

import httpx

from {{packageName}}.http_client import get_json

transport = httpx.MockTransport(
    lambda request: httpx.Response(200, json={"ok": True})
)
client = httpx.Client(transport=transport)
with patch(
    "{{packageName}}.http_client.httpx.Client",
    return_value=client,
):
    assert get_json("https://example.invalid/check") == {"ok": True}
print("HTTP: PASS - no network request")
```

Run: {{run}} python src/check_http.py

## If something fails

- Connection refused: start the target server and check its host and port.
- 401 or 403: the API requires authentication or permission. This starter does
  not implement authentication; add it deliberately and keep secrets outside code.
- Invalid JSON: check that the URL is an API endpoint, not an HTML page.

The helper uses a 20-second timeout per request and at most three attempts.
It retries transport failures and HTTP 5xx, not 4xx responses. Redirects are
disabled. It raises on unsuccessful status or invalid JSON.
Only idempotent GET is implemented. Do not copy its retry policy to payments
or email sending: a repeated request could repeat a real action.

## Learn more

https://www.python-httpx.org/
https://tenacity.readthedocs.io/
