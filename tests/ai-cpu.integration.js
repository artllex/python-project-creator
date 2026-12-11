// Opt-in real installation: generated AI project, CPU tensor, Keras and SDK imports, no API calls/model downloads.
const h = require("./helpers/managerHarness.cjs")();
const {
  fs,
  path,
  Uri,
  loadTemplates,
  loadModules,
  resourceRoot,
  createProjectFiles,
} = h;
const { selectTemplateLibraries } = require("../out/templateSelection");
const { prepareAiRuntime } = require("../out/aiRuntime");
const { execFileSync, spawn } = require("node:child_process");
const uv = process.env.PPC_UV || "uv";
const coreOnly = process.env.PPC_AI_CORE_ONLY === "1";
const run = (args, cwd) =>
  new Promise((resolve, reject) => {
    const c = spawn(uv, args, {
      cwd,
      stdio: "inherit",
      env: { ...process.env, KERAS_BACKEND: "torch", UV_SYSTEM_CERTS: "true" },
    });
    c.on("error", reject);
    c.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`uv exited ${code}`)),
    );
  });
(async () => {
  const evidence = path.resolve(__dirname, "../.runtime-tests");
  const executable = execFileSync(uv, ["python", "find", "3.12"], {
    encoding: "utf8",
  }).trim();
  const resolved = execFileSync(
    executable,
    ["-c", "import platform;print(platform.python_version())"],
    { encoding: "utf8" },
  ).trim();
  const ts = await loadTemplates(resourceRoot),
    mods = await loadModules(resourceRoot);
  const template = {
    ...selectTemplateLibraries(
      ts.find((t) => t.id === "minimal"),
      ["torch", "keras", "polars"],
    ),
    additionalRequirements: ["rich>=13"],
    ai: {
      kerasBackend: "torch",
      torchIndex: "https://download.pytorch.org/whl/cpu",
    },
  };
  const options = {
    parentUri: Uri.file(evidence),
    projectName: "ai-cpu-" + Date.now(),
    packageName: "ai_cpu",
    pythonVersion: "3.12",
    projectManager: "uv",
    pythonProvider: "uv",
    template,
    profile: "custom",
    modules: mods.filter(
      (m) =>
        [
          "ai-openai",
          "ai-gemini",
          "ai-anthropic",
          "ai-langchain",
          "ai-langgraph",
          "ai-llamaindex",
          "excel-openpyxl",
          "arrow-parquet",
          "plot-matplotlib",
          "package-build",
        ].includes(m.id) &&
        (!coreOnly || m.id === "ai-openai"),
    ),
    actions: {
      initializeGit: false,
      installPackages: true,
      openInVscode: false,
    },
  };
  const token = {
    isCancellationRequested: false,
    onCancellationRequested: () => ({ dispose() {} }),
  };
  if (process.env.PPC_AI_WHEEL_CACHE)
    options.template.ai = {
      ...JSON.parse(await fs.readFile(process.env.PPC_AI_WHEEL_CACHE, "utf8"))
        .ai,
      kerasBackend: "torch",
    };
  await prepareAiRuntime(
    options,
    { kind: "windows" },
    { executable },
    h.output,
    token,
  );
  const target = await createProjectFiles(options, resolved);
  const cwd = target.projectPath;
  await run(["sync", "--python", resolved], cwd);
  await fs.writeFile(
    path.join(cwd, "check.py"),
    `import torch, keras, polars as pl\nimport openai\n${coreOnly ? "" : "import google.genai, anthropic, langchain, langgraph, llama_index.core\nimport langchain_openai, langchain_google_genai, langchain_anthropic\nimport llama_index.llms.openai, llama_index.llms.google_genai, llama_index.llms.anthropic\nimport openpyxl, pyarrow, matplotlib, build\n"}assert torch.tensor([10,20,12]).sum().item()==42\nassert not torch.cuda.is_available()\nassert keras.backend.backend()=='torch'\nassert pl.DataFrame({'value':[10,20,12]}).select(pl.col('value').sum()).item()==42\nprint('${coreOnly ? "AI CPU / Keras / OpenAI SDK" : "AI CPU / Keras / provider and adapter imports"} PASS: 42')\n`,
  );
  await run(["run", "--locked", "python", "check.py"], cwd);
  await run(["lock", "--check"], cwd);
  await fs.writeFile(
    path.join(
      evidence,
      coreOnly
        ? "ai-cpu-core-runtime-result.json"
        : "ai-cpu-runtime-result.json",
    ),
    JSON.stringify(
      {
        status: "passed",
        root: cwd,
        python: resolved,
        checks: [
          "official CPU wheel source",
          "generated uv project sync",
          "PyTorch tensor 42",
          "Keras PyTorch backend",
          "Polars 42",
          ...(coreOnly
            ? ["OpenAI SDK import without requests"]
            : [
                "provider/framework/adapter imports without requests",
                "data/plot/build capability imports",
              ]),
          "lock check",
        ],
      },
      null,
      2,
    ),
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
