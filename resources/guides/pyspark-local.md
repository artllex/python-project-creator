# PySpark Local

This variant runs Spark on the same machine as the project using local[*].
It requires Python 3.11+ and Java 17 or 21 for this adapter's Spark 4.x range.
Do not install Spark Connect Client in the same environment: both expose pyspark.

## Java

The wizard checks Java in the selected Windows or WSL environment. Missing or
incompatible Java offers Install Java / Create files only / Cancel. Installation
uses Microsoft OpenJDK 17 through winget on Windows, or apt on Ubuntu/Debian WSL.
Other distributions require manual installation. Installation is only attempted
after your explicit choice. Set JAVA_HOME to the JDK directory, not java.exe.
Restart the terminal if its inherited environment is stale.

## Run

{{run}} python -m {{packageName}}.spark_local

The example shows five rows and stops the SparkSession. It sets worker Python
to the current interpreter. It does not configure a remote cluster or drivers.
Windows local Spark/Hadoop can impose additional filesystem/native-tool limits;
the creator does not download unofficial winutils binaries. Use WSL if needed.
Files only skips package installation; complete Java setup and manager install
before running. See https://spark.apache.org/docs/latest/api/python/getting_started/install.html.
