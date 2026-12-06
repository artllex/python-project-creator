# Spark Connect Client

Spark Connect runs computations on an existing Spark server. Your project
contains the Python client, not the server. It does not need local Java.
The creator adds pyspark-client and src/{{packageName}}/spark_connect.py.
PySpark Local and Spark Connect Client cannot share this project environment.

## Get a server address

Ask the server administrator for a Spark Connect address such as
sc://server-name:15002, compatible server/client versions and any authentication
requirements. The creator does not start a server or create cloud compute.
127.0.0.1 refers to this machine and works only when a server is running here.
This starter does not configure Databricks authentication.

## First connection

Open Terminal > New Terminal. Work from the root containing pyproject.toml.
Install project dependencies using your manager guide first.

In Windows PowerShell, replace the example address with your server:

$env:SPARK_REMOTE = "sc://server-name:15002"

In WSL/bash:

export SPARK_REMOTE="sc://server-name:15002"

Then, in that same terminal:

{{run}} python -m {{packageName}}.spark_connect

Expected result: a table with column id and rows 0 through 4, then return to
the prompt. The computation happens on the server. Keep credentials outside Git.

## If something fails

- Missing SPARK_REMOTE: set it in the current terminal before running.
- Connection refused or unavailable: check the address, server, port, VPN and
  access rules with the administrator. Reinstalling the client does not start a server.
- Protocol/version errors: align the client's supported Spark version with
  the server. Local Python still needs to satisfy the client's requirements.

If you later switch to local Spark in a different project, remove SPARK_REMOTE
from its terminal: Remove-Item Env:SPARK_REMOTE in PowerShell, or
unset SPARK_REMOTE in WSL/bash.

## Learn more

https://spark.apache.org/docs/latest/spark-connect-overview.html
