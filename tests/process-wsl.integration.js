const assert = require("node:assert/strict");
const { createVscodeMock, withVscode } = require("./helpers/vscode.cjs");
const { runWslScript, ProcessCancelledError } = withVscode(
  createVscodeMock(),
  () => ({
    ...require("../out/wslRunner"),
    ...require("../out/processRunner"),
  }),
);
const target = {
  kind: "wsl",
  distroName: process.env.PPC_WSL || "Ubuntu-22.04",
};
(async () => {
  let cancel,
    pid,
    buffer = "";
  const token = {
    isCancellationRequested: false,
    onCancellationRequested: (f) => {
      cancel = f;
      return { dispose() {} };
    },
  };
  const output = {
    appendLine() {},
    append(chunk) {
      buffer += chunk;
      const match = /__PPC_CHILD__(\d+)/.exec(buffer);
      if (match && !pid) {
        pid = Number(match[1]);
        token.isCancellationRequested = true;
        cancel();
      }
    },
  };
  await assert.rejects(
    runWslScript(
      target,
      'sleep 60 &\nchild=$!\nprintf "__PPC_CHILD__%s\\n" "$child"\nwait "$child"\n',
      [],
      output,
      token,
    ),
    (e) => e instanceof ProcessCancelledError,
  );
  assert.ok(pid, "Linux child PID was observed");
  const state = await runWslScript(
    target,
    'ps -o stat= -p "$1" || true',
    [String(pid)],
    { append() {}, appendLine() {} },
  );
  assert.ok(
    !state.stdout.trim() || state.stdout.trim().startsWith("Z"),
    "Linux descendant stopped: " + state.stdout,
  );
  console.log(
    JSON.stringify({
      status: "passed",
      distro: target.distroName,
      check: "WSL cancellation terminates Linux descendants",
    }),
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
