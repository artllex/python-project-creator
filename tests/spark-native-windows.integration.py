"""Opt-in test of a generated Windows Spark project, including cleanup."""

import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess

parser = argparse.ArgumentParser()
parser.add_argument("--project", type=Path, required=True)
args = parser.parse_args()
if os.name != "nt":
    raise SystemExit("This regression targets native Windows Spark.")
project = args.project.resolve()
manifest = json.loads((project / ".python-project-creator.json").read_text())
package = manifest["packageName"]
assert package.isidentifier()
python = project / ".venv/Scripts/python.exe"
env = dict(os.environ)
env["JAVA_HOME"] = str(Path(shutil.which("java")).resolve().parent.parent)
env.pop("SPARK_HOME", None)
env.pop("SPARK_REMOTE", None)
root = Path(__file__).resolve().parent.parent / ".runtime-tests"
root.mkdir(exist_ok=True)
failure = f"""
import sys,os
from {package}.spark_windows import create_session
spark=create_session()
try:
 paths=spark.sparkContext.parallelize([1,2],2).map(lambda n:__import__('sys').executable).collect()
 assert all(os.path.normcase(p)==os.path.normcase(sys.executable) for p in paths), paths
 print('WORKER_INTERPRETERS_PASS',flush=True)
finally:
 spark.stop()
raise RuntimeError('EXPECTED_APPLICATION_FAILURE')
"""
for case, command, expected in [
    ("normal", ["-m", package + ".spark_local"], 0),
    ("application-error", ["-c", failure], 1),
]:
    result = subprocess.run(
        [str(python), *command], cwd=project, env=env,
        text=True, encoding="utf-8", errors="replace", capture_output=True,
        timeout=120,
    )
    log = result.stdout + result.stderr
    (root / f"spark-native-windows-{case}.log").write_text(log, encoding="utf-8")
    assert result.returncode == expected, log
    assert "ERROR:" not in log and "could not be terminated" not in log, log
    assert "System nie mo" not in log, log
    assert "Exception ignored in atexit" not in log, log
    if case == "normal":
        assert "|  4|" in log, log
    else:
        assert "WORKER_INTERPRETERS_PASS" in log, log
        assert "EXPECTED_APPLICATION_FAILURE" in log, log
    print(case, "PASS")
(root / "spark-native-windows-result.json").write_text(
    json.dumps({"status": "passed", "project": str(project),
                "checks": ["table 0-4", "exact worker interpreter",
                           "application error remains visible",
                           "cleanup completes without path/taskkill errors"]}, indent=2),
    encoding="utf-8",
)
