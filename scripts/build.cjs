const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const repo = path.resolve(__dirname, "..");
const result = spawnSync(
  process.execPath,
  [path.join(repo, "node_modules/typescript/bin/tsc"), "-p", repo],
  { stdio: "inherit" },
);
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
// Only stale compiler outputs directly owned by src/*.ts are removed, after a successful build.
const out = path.join(repo, "out");
for (const name of fs.readdirSync(out)) {
  if (!/\.js(?:\.map)?$/.test(name)) continue;
  const source = name.replace(/\.js(?:\.map)?$/, ".ts");
  if (!fs.existsSync(path.join(repo, "src", source)))
    fs.unlinkSync(path.join(out, name));
}
