"""Opt-in loopback Spark Connect check using two disposable generated projects."""

import argparse
import json
import os
from pathlib import Path
import signal
import shutil
import socket
import subprocess
import time

parser = argparse.ArgumentParser()
parser.add_argument("--server-project", type=Path, required=True)
parser.add_argument("--client-project", type=Path, required=True)
args = parser.parse_args()
windows = os.name == "nt"
server = args.server_project.resolve()
client = args.client_project.resolve()
python = client / ".venv" / ("Scripts/python.exe" if windows else "bin/python")
spark = server / ".venv" / (
    "Lib/site-packages/pyspark" if windows else "lib/python3.11/site-packages/pyspark"
)
jar = next((spark / "jars").glob("spark-connect_*.jar"))
submit = spark / "bin" / ("spark-submit.cmd" if windows else "spark-submit")
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
log_path = server / "spark-connect-server-test.log"
env = dict(os.environ, SPARK_HOME=str(spark), SPARK_LOCAL_IP="127.0.0.1")
env["JAVA_HOME"] = str(Path(shutil.which("java")).resolve().parent.parent)
env.pop("SPARK_REMOTE", None)
command = [
    str(submit), "--master", "local[2]",
    "--conf", "spark.driver.host=127.0.0.1",
    "--conf", "spark.ui.enabled=false",
    "--conf", "spark.connect.grpc.binding.address=127.0.0.1",
    "--conf", f"spark.connect.grpc.binding.port={port}",
    "--class", "org.apache.spark.sql.connect.service.SparkConnectServer",
    str(jar),
]
with log_path.open("w", encoding="utf-8") as log:
    process = subprocess.Popen(
        command, cwd=server, env=env, stdout=log, stderr=subprocess.STDOUT,
        creationflags=subprocess.CREATE_NO_WINDOW if windows else 0,
        start_new_session=not windows,
    )
    try:
        deadline = time.monotonic() + 90
        while True:
            if process.poll() is not None:
                raise RuntimeError(f"Spark server exited; see {log_path}")
            try:
                with socket.create_connection(("127.0.0.1", port), timeout=1):
                    break
            except OSError:
                if time.monotonic() > deadline:
                    raise TimeoutError(f"Spark server did not start; see {log_path}")
                time.sleep(0.2)
        result = subprocess.run(
            [str(python), "-m", "demo.spark_connect"], cwd=client,
            env=dict(os.environ, SPARK_REMOTE=f"sc://127.0.0.1:{port}"),
            text=True, capture_output=True, timeout=90,
        )
        if result.returncode:
            raise RuntimeError(result.stdout + result.stderr)
        assert "|  4|" in result.stdout, result.stdout
        report = {
            "status": "passed", "transport": "loopback gRPC",
            "server": str(server), "client": str(client),
            "checks": ["separate client environment", "real range(5).show()",
                       "generated client main", "SparkSession.stop"],
        }
        destination = Path(__file__).resolve().parent.parent / ".runtime-tests"
        (destination / "ms02-connect-loopback-result.json").write_text(
            json.dumps(report, indent=2), encoding="utf-8"
        )
        print(json.dumps(report))
    finally:
        if windows:
            subprocess.run(["taskkill", "/PID", str(process.pid), "/T", "/F"],
                           capture_output=True, check=False)
        else:
            os.killpg(process.pid, signal.SIGTERM)
        process.wait(timeout=15)
