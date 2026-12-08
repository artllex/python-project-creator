const { test, assert, fs, path, os, runProcess, output } =
  require("./helpers/managerHarness.cjs")();
const { gitConfigEnvironment } = require("../out/gitConfigEnvironment");
test("Git config encoding preserves empty values, quotes, spaces and existing parameters without mutating input", () => {
  const env = {
    PATH: "keep",
    GIT_CONFIG_COUNT: "2",
    GIT_CONFIG_KEY_0: "credential.https://example.com.helper",
    GIT_CONFIG_KEY_1: "test.value",
    GIT_CONFIG_VALUE_1: "a'b c",
    GIT_CONFIG_PARAMETERS: "'test.previous=kept'",
  };
  const result = gitConfigEnvironment(env);
  assert.equal(result.PATH, "keep");
  assert.equal(result.GIT_CONFIG_COUNT, undefined);
  assert.match(
    result.GIT_CONFIG_PARAMETERS,
    /credential.https:\/\/example.com.helper='/,
  );
  assert.ok(result.GIT_CONFIG_PARAMETERS.includes("'test.value=a'\\''b c'"));
  assert.ok(result.GIT_CONFIG_PARAMETERS.startsWith(env.GIT_CONFIG_PARAMETERS));
  assert.equal(env.GIT_CONFIG_COUNT, "2");
  assert.equal(
    gitConfigEnvironment({
      GIT_CONFIG_COUNT: "1",
      GIT_CONFIG_KEY_0: "unrelated.value",
    }).GIT_CONFIG_COUNT,
    "1",
  );
});
test("real Git init and transitive Git calls accept a lost empty helper and preserve effective configuration", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "ppc-git-env-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const env = { ...process.env };
  for (const key of Object.keys(env))
    if (/^GIT_CONFIG_(COUNT|KEY_\d+|VALUE_\d+|PARAMETERS)$/.test(key))
      delete env[key];
  Object.assign(env, {
    GIT_CONFIG_COUNT: "3",
    GIT_CONFIG_KEY_0: "credential.https://example.com.helper",
    GIT_CONFIG_KEY_1: "test.value",
    GIT_CONFIG_VALUE_1: "a'b c",
    GIT_CONFIG_KEY_2: "core.ignorecase",
    GIT_CONFIG_VALUE_2: "false",
  });
  // Use explicit conversion on every OS; runProcess also applies it automatically on Windows.
  await runProcess("git", ["init"], {
    cwd: root,
    env: gitConfigEnvironment(env),
    output,
  });
  const child = await runProcess(
    process.execPath,
    [
      "-e",
      "process.stdout.write(require('node:child_process').execFileSync('git',['config','--get','test.value'],{encoding:'utf8'}))",
    ],
    { cwd: root, env: gitConfigEnvironment(env), output },
  );
  assert.equal(child.stdout.trim(), "a'b c");
  if (process.platform === "win32") {
    const automatic = await runProcess(
      "git",
      ["config", "--get", "core.ignorecase"],
      { cwd: root, env, output },
    );
    assert.equal(automatic.stdout.trim(), "false");
  }
});
