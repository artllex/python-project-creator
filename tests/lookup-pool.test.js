const { test } = require("node:test");
const assert = require("node:assert/strict");
const { mapConcurrent } = require("../out/asyncPool");
const deferred = () => {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
};
test("metadata lookup pool bounds work, retains input order and drains in-flight work before rejecting", async () => {
  let active = 0,
    maximum = 0;
  const gates = Array.from({ length: 6 }, deferred);
  const pending = mapConcurrent([0, 1, 2, 3, 4, 5], 3, async (n) => {
    maximum = Math.max(maximum, ++active);
    await gates[n].promise;
    --active;
    return n * 2;
  });
  assert.equal(active, 3);
  for (const gate of gates) gate.resolve();
  assert.deepEqual(await pending, [0, 2, 4, 6, 8, 10]);
  assert.equal(maximum, 3);
  const gate = deferred();
  let drained = false,
    started = 0;
  const failed = mapConcurrent([0, 1, 2, 3], 2, async (n) => {
    started++;
    if (n === 0) throw Error("lookup failed");
    await gate.promise;
    drained = true;
    return n;
  });
  const assertion = assert.rejects(failed, /lookup failed/);
  await Promise.resolve();
  assert.equal(drained, false);
  gate.resolve();
  await assertion;
  assert.equal(drained, true);
  assert.equal(started, 2);
});
test("bounded Conda searches keep YAML order, skip existing requirements and request pip consent once", async () => {
  const { planCondaSpecification } = require("./helpers/managerHarness.cjs")();
  const lookups = [],
    approvals = [];
  const result = await planCondaSpecification(
    "channels: [conda-forge]\ndependencies: [python=3.11.15, ruff]\n",
    ["ruff", "pytest", "numpy", "httpx[http2]", "pytest"],
    "3.11.15",
    async (name) => {
      lookups.push(name);
      return true;
    },
    async (items) => {
      approvals.push(items);
      return true;
    },
  );
  assert.deepEqual(lookups, ["pytest", "numpy"]);
  assert.deepEqual(approvals, [["httpx[http2]"]]);
  assert.ok(result.indexOf("pytest") < result.indexOf("numpy"));
});
