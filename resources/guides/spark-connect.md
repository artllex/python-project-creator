# Spark Connect Client

This variant installs pyspark-client for an existing compatible Spark Connect
server. It does not require Java on the client and does not create a cluster.
Do not select PySpark Local in the same environment.

## Connect

Set SPARK_REMOTE in your shell to the endpoint supplied by the administrator,
for example sc://host:15002 for a compatible deployment. Then run:

{{run}} python -m {{packageName}}.spark_connect

Align the client version with your server's compatibility policy. Credentials,
TLS and network access are deployment-specific; never commit endpoint tokens.
No connection is made when the generated module is imported. A real connection
requires your server. Databricks Connect is a separate planned integration.
See https://spark.apache.org/docs/latest/spark-connect-overview.html.
