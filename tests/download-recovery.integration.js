const fs = require("node:fs/promises"),
  path = require("node:path"),
  http = require("node:http"),
  os = require("node:os"),
  assert = require("node:assert/strict"),
  { spawnSync } = require("node:child_process");
const { withVscode, createVscodeMock, Uri } = require("./helpers/vscode.cjs");
const { createUvProjectEnvironment } = withVscode(createVscodeMock(), () =>
  require("../out/uvProjectEnvironment"),
);
(async () => {
  const root = await fs.mkdtemp(
    path.join(os.tmpdir(), "ppc-download-recovery-"),
  );
  const wheel = path.join(root, "ppc_download_fixture-0.1.0-py3-none-any.whl");
  const python = process.env.PPC_TEST_PYTHON;
  assert.ok(python, "PPC_TEST_PYTHON must point to an existing interpreter");
  const built = spawnSync(
    python,
    [
      "-c",
      String.raw`import sys,zipfile
with zipfile.ZipFile(sys.argv[1],'w') as z:
 z.writestr('ppc_download_fixture.py','value = 42\n')
 z.writestr('ppc_download_fixture-0.1.0.dist-info/METADATA','Metadata-Version: 2.1\nName: ppc-download-fixture\nVersion: 0.1.0\n')
 z.writestr('ppc_download_fixture-0.1.0.dist-info/WHEEL','Wheel-Version: 1.0\nGenerator: PPC-test\nRoot-Is-Purelib: true\nTag: py3-none-any\n')
 z.writestr('ppc_download_fixture-0.1.0.dist-info/RECORD','')`,
      wheel,
    ],
    { encoding: "utf8" },
  );
  assert.equal(built.status, 0, built.stderr);
  const body = await fs.readFile(wheel);
  let requests = 0;
  const logs = [];
  const server = http.createServer((req, res) => {
    requests++;
    if (requests === 1) {
      const timer = setTimeout(() => res.end(body), 2500);
      res.on("close", () => clearTimeout(timer));
      return;
    }
    res.writeHead(200, {
      "Content-Type": "application/octet-stream",
      "Content-Length": body.length,
    });
    res.end(body);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/${path.basename(wheel)}`;
    await fs.writeFile(
      path.join(root, "pyproject.toml"),
      `[project]
name="ppc-recovery-test"
version="0.1.0"
requires-python=">=3.11"
dependencies=["ppc-download-fixture @ ${url}"]
`,
    );
    process.env.UV_HTTP_TIMEOUT = "1";
    process.env.UV_HTTP_CONNECT_TIMEOUT = "1";
    process.env.UV_HTTP_RETRIES = "0";
    const token = {
      isCancellationRequested: false,
      onCancellationRequested: () => ({ dispose() {} }),
    };
    await createUvProjectEnvironment(
      { actions: { installPackages: true } },
      { kind: "windows", projectPath: root, projectUri: Uri.file(root) },
      { executable: python, resolvedVersion: "3.11.15" },
      "uv",
      { append: (s) => logs.push(s), appendLine: (s) => logs.push(s) },
      token,
    );
    assert.ok(requests >= 2);
    assert.ok(logs.some((line) => line.includes("retrying automatically")));
    const check = spawnSync(
      path.join(root, ".venv", "Scripts", "python.exe"),
      ["-c", "import ppc_download_fixture;print(ppc_download_fixture.value)"],
      { encoding: "utf8" },
    );
    assert.equal(check.status, 0, check.stderr);
    assert.equal(check.stdout.trim(), "42");
    console.log(
      JSON.stringify({
        status: "passed",
        requests,
        automaticRecovery: true,
        importResult: 42,
        fixture: root,
      }),
    );
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
