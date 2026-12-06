# Email SMTP

SMTP is the protocol used to submit outgoing email to a mail server.
This module adds src/{{packageName}}/email_sender.py and .env.example.
It uses Python's standard library; there is no extra mail package to install.
Importing it never sends a message. Calling send_email(...) can send one.

## First check without sending mail

Open Terminal > New Terminal. Work from the project root, containing
pyproject.toml. Create src/check_email.py:

```python
import os
from unittest.mock import patch

from {{packageName}}.email_sender import send_email

settings = {
    "SMTP_HOST": "example.invalid",
    "SMTP_FROM": "sender@example.invalid",
    "SMTP_TLS_MODE": "ssl",
    "SMTP_PORT": "465",
    "SMTP_USER": "",
}
with patch.dict(os.environ, settings), patch("smtplib.SMTP_SSL") as smtp:
    send_email("recipient@example.invalid", "Local test", "Hello")
    smtp.return_value.__enter__.return_value.send_message.assert_called_once()
print("SMTP: PASS - no connection and no message sent")
```

Run: {{run}} python src/check_email.py

Expected result: SMTP: PASS - no connection and no message sent.
The mock replaces the network connection, so no SMTP account is needed.

## Configure a real server

Obtain the host, TLS mode, port, allowed sender and authentication instructions
from your mail provider. .env.example lists the variable names only.
Neither this application nor Python automatically reads .env files.
Set variables in the same terminal from which you run your program.

Windows PowerShell example, using your provider's actual values:

$env:SMTP_HOST = "smtp.example.com"
$env:SMTP_FROM = "sender@example.com"
$env:SMTP_TLS_MODE = "ssl"
$env:SMTP_PORT = "465"

WSL/bash equivalent:

export SMTP_HOST="smtp.example.com"
export SMTP_FROM="sender@example.com"
export SMTP_TLS_MODE="ssl"
export SMTP_PORT="465"

These are placeholders, not a working account. If your server requires login,
also supply SMTP_USER and SMTP_PASSWORD through an approved secret mechanism.
Do not put real passwords in code, .env.example or Git. Some providers require
an application password or a different authentication method; this starter
supports username/password login, not OAuth.

## Send intentionally

In your Python code, call:

```python
from {{packageName}}.email_sender import send_email

send_email(
    "your-test-recipient@example.com", "Test", "Hello from this project"
)
```

Use a recipient you control and run only when you intend to send mail.
SSL commonly uses port 465. STARTTLS commonly uses 587; set
SMTP_TLS_MODE=starttls when your provider requires it. TLS certificates are
verified. There is no plaintext mode or automatic retry after sending.

## If something fails

- Missing SMTP_HOST or SMTP_FROM: set the variable before running the program.
- Authentication failed: check provider requirements and the account credentials.
- Connection refused or timeout: check the host, port and network access.
- Certificate failure: verify the server configuration; do not disable validation.

## Learn more

https://docs.python.org/3/library/smtplib.html
