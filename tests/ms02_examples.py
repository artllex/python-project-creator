import os
from importlib.util import find_spec
from unittest.mock import MagicMock, patch

import httpx
import pytest
from tenacity import wait_none

from demo import email_sender, http_client


@pytest.mark.parametrize("status, expected", [(200, 1), (404, 1), (503, 3)])
def test_http_retry_boundary(status, expected):
    calls = []

    def handle(request):
        calls.append(request)
        return httpx.Response(status, json={"ok": True})

    original = httpx.Client
    with patch.object(
        http_client.httpx,
        "Client",
        side_effect=lambda **kw: original(
            transport=httpx.MockTransport(handle), **kw
        ),
    ):
        get = http_client.get_json.retry_with(wait=wait_none())
        if status == 200:
            assert get("https://example.invalid") == {"ok": True}
        else:
            with pytest.raises(
                (httpx.HTTPStatusError, http_client.TransientResponseError)
            ):
                get("https://example.invalid")
    assert len(calls) == expected


@pytest.mark.parametrize("mode", ["ssl", "starttls"])
def test_email_is_explicit_and_uses_verified_tls(mode):
    connection = MagicMock()
    with (
        patch.dict(
            os.environ,
            {
                "SMTP_HOST": "smtp.example.invalid",
                "SMTP_FROM": "sender@example.invalid",
                "SMTP_TLS_MODE": mode,
                "SMTP_USER": "user",
                "SMTP_PASSWORD": "temporary-test-value",
            },
            clear=False,
        ),
        patch.object(
            email_sender.smtplib, "SMTP_SSL", return_value=connection
        ) as ssl,
        patch.object(
            email_sender.smtplib, "SMTP", return_value=connection
        ) as smtp,
    ):
        ssl.assert_not_called()
        smtp.assert_not_called()
        email_sender.send_email("recipient@example.invalid", "Test", "Body")
        active = ssl if mode == "ssl" else smtp
        active.assert_called_once()
        session = connection.__enter__.return_value
        session.login.assert_called_once()
        session.send_message.assert_called_once()
        if mode == "ssl":
            context = active.call_args.kwargs["context"]
        else:
            context = session.starttls.call_args.kwargs["context"]
        assert context.check_hostname


def test_connect_never_assumes_a_server():
    if find_spec("demo.spark_connect") is None:
        return  # Local variant has a real Spark session check in the harness.
    from demo import spark_connect

    with patch.dict(os.environ, {}, clear=True):
        with pytest.raises(KeyError, match="SPARK_REMOTE"):
            spark_connect.main()
