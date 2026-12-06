// Opt-in metadata-only benchmark. Does not install packages or change environments.
const { spawn } = require("node:child_process");
const fs = require("node:fs/promises");
const path = require("node:path");
const { performance } = require("node:perf_hooks");
const { mapConcurrent } = require("../out/asyncPool");
const executable =
  process.env.PPC_CONDA ||
  path.resolve(".runtime-tests/miniforge/Scripts/conda.exe");
const requirements = ["ruff", "pytest", "httpx", "numpy", "pandas", "scipy"];
const search = (name) =>
  new Promise((resolve, reject) => {
    const args = [
      "search",
      "--json",
      "--override-channels",
      "--channel",
      "conda-forge",
      name,
    ];
    const command = process.env.PPC_WSL ? "wsl.exe" : executable;
    const actual = process.env.PPC_WSL
      ? ["--distribution", process.env.PPC_WSL, "--exec", executable, ...args]
      : args;
    const proc = spawn(command, actual, { windowsHide: true });
    let stdout = "",
      stderr = "";
    proc.stdout.on("data", (value) => (stdout += value));
    proc.stderr.on("data", (value) => (stderr += value));
    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code !== 0) return reject(Error(name + ": " + stderr));
      try {
        const parsed = JSON.parse(stdout);
        resolve(
          Object.values(parsed).some(
            (value) => Array.isArray(value) && value.length,
          ),
        );
      } catch (error) {
        reject(error);
      }
    });
  });
(async () => {
  await mapConcurrent(requirements, 1, search); // warm the same package/index cache for both modes
  const samples = [];
  for (const concurrency of [1, 3, 3, 1, 1, 3]) {
    const start = performance.now();
    const results = await mapConcurrent(requirements, concurrency, search);
    if (!results.every(Boolean))
      throw Error("Search results differ from expected availability");
    const sample = {
      concurrency,
      milliseconds: Math.round(performance.now() - start),
    };
    samples.push(sample);
    console.log(JSON.stringify(sample));
  }
  const result = {
    cache: "warm, shared index cache; alternating order; no cold-cache claim",
    requirements,
    samples,
  };
  const destination = path.resolve(
    ".runtime-tests/conda-search-benchmark" +
      (process.env.PPC_WSL ? "-wsl" : "-windows") +
      ".json",
  );
  await fs.writeFile(destination, JSON.stringify(result, null, 2));
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
