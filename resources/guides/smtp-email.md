# Email SMTP

email_sender.py uses smtplib and EmailMessage from the Python standard library.
This module adds no runtime package. Importing it never sends mail.

## Configure

.env.example lists SMTP_HOST, SMTP_PORT, SMTP_TLS_MODE, SMTP_FROM, SMTP_USER
and SMTP_PASSWORD with no credentials. Export the values in your shell or load
them using your application's configuration system. The example is not
automatically loaded. Keep a real .env untracked.

TLS mode ssl uses SMTP_SSL (default port 465). Mode starttls uses SMTP followed
by STARTTLS (default port 587). Both verify TLS certificates. No plaintext-only
mode is provided. If SMTP_USER is set, SMTP_PASSWORD must be supplied.

## Send intentionally

Import send_email from {{packageName}}.email_sender and call it with recipient,
subject and body only when you intend to send. Test first with a dedicated test
server and test recipients; never send to real recipients in automated tests.
Mock SMTP_SSL/SMTP for unit tests. Do not retry sends automatically: delivery
may have succeeded even if the acknowledgement was lost.
See https://docs.python.org/3/library/smtplib.html.
