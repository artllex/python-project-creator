# REST API service

FastAPI and uvicorn provide an HTTP service. pytest and httpx support the
generated in-process health test. Creating/importing the module starts no server.

## Run locally

{{run}} uvicorn {{packageName}}.api:app --reload --host 127.0.0.1

Open http://127.0.0.1:8000/health or /docs while the server is running.
The health endpoint returns {"status": "ok"}. Stop the server with Ctrl+C.

## Test

{{run}} pytest tests/test_api_health.py

The test uses TestClient without a network listener. Add application routes and
validation to api.py. Existing api.py and health tests are preserved during
Add Modules. Authentication, production hosting and public exposure require
separate configuration; the starter is a development service.
See https://fastapi.tiangolo.com/tutorial/testing/.
