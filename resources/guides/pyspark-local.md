# PySpark Local

Spark processes data using a Python interface and a Java engine.
This module runs Spark on this machine with local[*], using available CPU cores.
It adds pyspark[sql], compatible pandas and src/{{packageName}}/spark_local.py.
It cannot coexist with Spark Connect Client in the same project environment.

## Check Java and Python

Open Terminal > New Terminal at the project root containing pyproject.toml.
Install project dependencies using your manager guide first.

java -version
{{run}} python --version

This adapter targets Spark 4.x, Python 3.11+ and Java 17 or 21.
JAVA_HOME, if needed, points to the JDK directory, not java.exe or the bin folder.
After installing Java, open a new terminal so it receives the updated environment.

The creator checks Java only when this module is selected. Its installation
prompt offers Install, Create files only and Cancel. Windows uses an approved
winget install; supported WSL/apt systems use an approved Java installation.
Other distributions may need a manual JDK installation.
Create files only leaves the example in place; install Java and the project
dependencies before trying to run it.

## First computation

{{run}} python -m {{packageName}}.spark_local

Expected result: a table with column id and rows 0 through 4, followed by a
return to the terminal prompt. The example stops its session when finished.
Spark prints startup logs as well as the table; logs alone do not mean failure.

## If something fails

- Java not found: check java -version and JAVA_HOME in this terminal.
- SPARK_REMOTE is set: remove it for local mode. In PowerShell use
  Remove-Item Env:SPARK_REMOTE; in WSL/bash use unset SPARK_REMOTE.
- pandas compatibility: keep the generated pandas>=2.2,<3 constraint unless
  you deliberately validate a newer combination.

On Windows, warnings about winutils.exe, native Hadoop libraries or incubator
modules can appear while this small local computation succeeds. They do not
prove that every filesystem or Hadoop operation will work. Do not download
an arbitrary winutils.exe to silence them. WSL is an alternative for workloads
that depend on native Hadoop integration.

The Windows example includes spark_windows.py for paths containing spaces
and orderly process cleanup. Successful termination messages can appear at
exit. Errors, a nonzero exit code or leftover processes require investigation.
The helper targets this standalone Spark 4.x example and one session; review
the lifecycle before embedding Spark in a larger, long-running application.

## Next steps

Replace the example range with your input and transformations. Keep reusable
code under src. Start with a small dataset before using all available memory.

## Learn more

https://spark.apache.org/docs/latest/api/python/getting_started/index.html
