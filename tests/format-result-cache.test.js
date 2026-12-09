const test = require("node:test");
const assert = require("node:assert/strict");
const { FormatResultCache } = require("../out/formatResultCache");
test("cache reuses original and formatted blocks, invalidates on context changes and expires", async () => {
  let time = 0,
    calls = 0;
  const cache = new FormatResultCache(30, () => time);
  const format = (context, code) =>
    cache.format(context, "python", code, async () => {
      calls++;
      return "print(42)\n";
    });
  await format("config1", "print(42    )\n");
  await format("config1", "print(42)\n");
  assert.equal(calls, 1);
  await format("config2", "print(42)\n");
  assert.equal(calls, 2);
  time = 31;
  await format("config2", "print(42)\n");
  assert.equal(calls, 3);
});
test("missing tools, failed calls and oversized output are never cached", async () => {
  const cache = new FormatResultCache();
  let calls = 0;
  for (let i = 0; i < 2; i++)
    await cache.format("x", "r", "code", async () => {
      calls++;
      return undefined;
    });
  assert.equal(calls, 2);
  await assert.rejects(
    cache.format("x", "r", "code", async () => {
      throw Error("missing");
    }),
  );
  for (let i = 0; i < 2; i++)
    await cache.format("x", "r", "large", async () => {
      calls++;
      return "a".repeat(33000);
    });
  assert.equal(calls, 4);
});
