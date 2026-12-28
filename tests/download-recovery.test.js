const test = require("node:test");
const assert = require("node:assert/strict");
const { withVscode, createVscodeMock } = require("./helpers/vscode.cjs");
const { policy, errors } = withVscode(createVscodeMock(), () => ({
  policy: require("../out/downloadRecovery"),
  errors: require("../out/processRunner"),
}));
const token = { isCancellationRequested: false };
const output = { appendLine() {} };
const failure = (text) =>
  new errors.ProcessExecutionError("uv failed", {
    exitCode: 1,
    stdout: "",
    stderr: text,
  });
test("uv HTTP defaults are process-local and respect configured timeout aliases and zero retries", () => {
  const input = {
    UV_HTTP_RETRIES: "0",
    UV_REQUEST_TIMEOUT: "240",
    SECRET: "keep",
  };
  const env = policy.uvDownloadEnvironment(input);
  assert.equal(env.UV_HTTP_TIMEOUT, "240");
  assert.equal(env.UV_HTTP_RETRIES, "0");
  assert.equal(env.SECRET, "keep");
  assert.equal(input.UV_HTTP_TIMEOUT, undefined);
  assert.equal(policy.uvDownloadEnvironment({}).UV_HTTP_TIMEOUT, "120");
  assert.match(policy.uvDownloadShellDefaults, /UV_HTTP_TIMEOUT:-/);
});
test("first timeout is recovered automatically without prompting", async () => {
  let calls = 0,
    prompts = 0;
  const result = await policy.recoverDownload(
    async () => {
      if (++calls === 1)
        throw failure("Failed to download virtualenv: operation timed out");
      return 42;
    },
    output,
    token,
    async () => {
      prompts++;
      return false;
    },
  );
  assert.equal(result, 42);
  assert.equal(calls, 2);
  assert.equal(prompts, 0);
});
test("persistent timeout offers in-place retry and remains bounded automatically", async () => {
  let calls = 0,
    prompts = 0;
  const err = failure("network timeout");
  await assert.rejects(
    policy.recoverDownload(
      async () => {
        calls++;
        throw err;
      },
      output,
      token,
      async () => {
        prompts++;
        return false;
      },
    ),
    (e) => e === err,
  );
  assert.equal(calls, 2);
  assert.equal(prompts, 1);
  calls = 0;
  assert.equal(
    await policy.recoverDownload(
      async () => {
        if (++calls <= 2) throw err;
        return 42;
      },
      output,
      token,
      async () => true,
    ),
    42,
  );
});
test("certificates, authentication, conflicts, missing tools and cancellation do not retry", async () => {
  for (const err of [
    failure("certificate failed: operation timed out"),
    failure("HTTP 401 operation timed out"),
    failure("No solution found"),
    new errors.ProcessCancelledError(),
    new errors.ProcessExecutionError(
      "missing",
      { exitCode: 127, stdout: "", stderr: "network timeout" },
      "missing",
    ),
  ]) {
    let calls = 0;
    await assert.rejects(
      policy.recoverDownload(
        async () => {
          calls++;
          throw err;
        },
        output,
        token,
      ),
    );
    assert.equal(calls, 1);
  }
  let calls = 0;
  const cancelled = { isCancellationRequested: false };
  await assert.rejects(
    policy.recoverDownload(
      async () => {
        calls++;
        cancelled.isCancellationRequested = true;
        throw failure("network timeout");
      },
      output,
      cancelled,
    ),
    errors.ProcessCancelledError,
  );
  assert.equal(calls, 1);
});
