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

## Windows startup and shutdown

The standalone example uses spark_windows.py to handle paths containing spaces
and wait for PySpark's asynchronous process-tree cleanup before Python exits.
The worker interpreter remains the project's exact executable. PySpark itself
is not patched; real startup errors and cleanup timeouts remain visible.
PySpark may print successful process-termination messages on exit. The helper
uses the Spark 4.x gateway launcher and explicit SparkContext constructor, and
is intended for this single-session standalone example, not embedded applications.
Warnings about missing native Hadoop/winutils are separate: this example does
not install unofficial binaries or claim support for every Hadoop filesystem.
