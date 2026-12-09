"""Test instrumentation only: delegates all parsing/linting to real SQLFluff."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time


def main():
    root = Path(os.environ["PPC_SQLFLUFF_TEST_ROOT"])
    args = sys.argv[1:]
    data = sys.stdin.buffer.read() if "-" in args else None
    target = next((arg.strip('"') for arg in args if arg.strip('"').endswith(".sql")), "")
    record = {"args": args, "stdin": data is not None, "stdinBytes": len(data or b""), "target": target}

    def log(event, **details):
        with (root / "proxy.events.jsonl").open("a", encoding="utf-8") as file:
            file.write(json.dumps({"event": event, **record, **details}) + "\n")

    log("start")
    # Deterministic race: the host deletes the backing file before releasing us.
    if "lint" in args and target.endswith("000000000001.sql"):
        deadline = time.monotonic() + 12
        while not (root / "release-race").exists() and time.monotonic() < deadline:
            time.sleep(0.02)
    result = subprocess.run([sys.executable, "-m", "sqlfluff", *args], input=data, capture_output=True)
    log("finish", code=result.returncode, missingPath=b"Specified path does not exist" in result.stderr)
    sys.stdout.buffer.write(result.stdout)
    sys.stderr.buffer.write(result.stderr)
    return result.returncode
