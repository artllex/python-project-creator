# REST API service

A REST API lets other programs call your application over HTTP.
FastAPI handles requests; uvicorn runs the local server.
The creator adds src/{{packageName}}/api.py with a /health endpoint and
tests/test_api.py. pytest and httpx support the generated health test.

## Start the server

Open Terminal > New Terminal in VS Code. Run from the project root containing
pyproject.toml, after installing dependencies with your manager:

{{run}} uvicorn {{packageName}}.api:app --reload --host 127.0.0.1

Wait for Application startup complete. The terminal stays busy while the
server is running. Keep it open; use another terminal for other commands.

Open http://127.0.0.1:8000/health in a browser.
Expected result: {"status":"ok"}.
Open http://127.0.0.1:8000/docs to inspect the interactive API documentation.
Use Try it out, then Execute to call /health there.
Stop the server with Ctrl+C in its terminal.

## Run the test

In another terminal at the same project root:

{{run}} pytest tests/test_api.py

Expected result: the health test passes. It uses a test client and does not
require a separately running uvicorn server.

## Add your own endpoint

Edit src/{{packageName}}/api.py, add a route, and add a corresponding test.
--reload restarts the development server when code changes. A request to
/favicon.ico may return 404 because this starter has no website icon.

## If something fails

- Connection refused: the server is stopped, still starting, or uses another port.
- Address already in use: stop the other server or add --port 8001 and use
  that port in the browser and any client examples.
- Module not found: check the project root and install the project first.
- A dependency deprecation warning may appear even when a test passes.
  Record it and review the dependency versions; do not hide warnings blindly.

This command runs a local development server. Production hosting needs separate
configuration for network exposure, authentication, deployment and monitoring.

## Learn more

https://fastapi.tiangolo.com/tutorial/
