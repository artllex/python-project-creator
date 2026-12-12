const h = require("./helpers/managerHarness.cjs")();
const {
  test,
  assert,
  fs,
  path,
  os,
  Uri,
  loadModules,
  loadTemplates,
  resourceRoot,
  resolveModuleDependencies,
  createProjectFiles,
  updateGeneratedProject,
  parseManifest,
  mockVscode,
  tooling,
  token,
  output,
} = h;
const { renderCi } = require("../out/moduleAssets");
const { ensureSparkRuntime, javaMajor } = require("../out/javaRuntime");
const { parse } = require("yaml");
async function setup() {
  const [modules, templates] = await Promise.all([
    loadModules(resourceRoot),
    loadTemplates(resourceRoot),
  ]);
  return {
    modules,
    options: {
      parentUri: Uri.file(
        await fs.mkdtemp(path.join(os.tmpdir(), "ppc-ms02-")),
      ),
      projectName: "demo",
      packageName: "demo",
      pythonVersion: "3.11",
      projectManager: "uv",
      pythonProvider: "uv",
      template: templates.find((t) => t.id === "minimal"),
      profile: "custom",
      modules: [],
      actions: {
        initializeGit: false,
        installPackages: false,
        openInVscode: false,
      },
    },
  };
}
test("MS02 dependency graph and manifest reject conflicting Spark variants; REST includes tests", async () => {
  const { modules } = await setup();
  assert.throws(
    () =>
      resolveModuleDependencies(["pyspark-local", "spark-connect"], modules),
    /not both/,
  );
  assert.ok(
    resolveModuleDependencies(["rest-api"], modules).some(
      (m) => m.id === "pytest",
    ),
  );
  assert.throws(
    () =>
      parseManifest(
        JSON.stringify({
          ...h.sample,
          modules: ["pyspark-local", "spark-connect"],
        }),
      ),
    /manifest is invalid/,
  );
});
test("MS02 CI follows selected checks and all five manager adapters, with exact Python pin", async () => {
  const { modules, options } = await setup();
  for (const manager of ["uv", "poetry", "pdm", "hatch", "conda"]) {
    const workflow = parse(
      renderCi({ ...options, projectManager: manager }, "3.11.15"),
    );
    assert.deepEqual(workflow.permissions, { contents: "read" });
    assert.ok(workflow.on.push);
    assert.equal(workflow.jobs.checks.steps.at(-1).name, "Check Python");
    assert.ok(
      workflow.jobs.checks.steps.some((s) =>
        s.run?.includes(
          manager === "uv"
            ? "uv sync --locked"
            : manager === "hatch"
              ? "hatch dep sync"
              : manager === "conda"
                ? "conda env create"
                : manager + " sync",
        ),
      ),
    );
    assert.ok(
      !workflow.jobs.checks.steps.some((s) =>
        /Ruff|Tests|Type checks|Build package/.test(s.name),
      ),
    );
  }
  const selected = {
    ...options,
    template: { ...options.template, id: "package" },
    modules: resolveModuleDependencies(
      ["ruff", "pytest", "mypy", "pyspark-local"],
      modules,
    ),
  };
  const steps = parse(renderCi(selected, "3.11.15")).jobs.checks.steps;
  for (const name of [
    "Ruff lint",
    "Ruff format",
    "Tests",
    "Type checks",
    "Build package",
    "Check distributions",
  ])
    assert.ok(steps.some((s) => s.name === name));
  assert.ok(steps.some((s) => s.uses?.startsWith("actions/setup-java@")));
  assert.throws(() => renderCi(options, "3.11; echo bad"), /exact Python/);
});
test("MS02 create and extend preserve examples, env values and hand-written workflow; repeated addition is idempotent", async () => {
  const { modules, options } = await setup();
  const target = await createProjectFiles(options, "3.11.15");
  const root = target.projectPath,
    read = (n) => fs.readFile(path.join(root, n), "utf8"),
    write = (n, v) => fs.writeFile(path.join(root, n), v);
  const ids = [
    "github-actions",
    "spark-connect",
    "rest-api",
    "http-client",
    "smtp-email",
  ];
  const expanded = {
    ...options,
    modules: resolveModuleDependencies(ids, modules),
  };
  const manifest = parseManifest(await read(".python-project-creator.json"));
  await write(
    ".env.example",
    "export SMTP_HOST = mail.example\n# Manual note\n",
  );
  const apply = () =>
    updateGeneratedProject(
      target,
      manifest,
      expanded,
      expanded.modules.map((m) => m.id),
      undefined,
      false,
    );
  await apply();
  for (const id of ids)
    assert.match(
      await read(
        "docs/guides/" +
          require("../out/guideCatalog").guideDescriptor(id).fileName,
      ),
      /^# /,
    );
  for (const file of [
    "api.py",
    "http_client.py",
    "email_sender.py",
    "spark_connect.py",
  ])
    assert.ok(await read("src/demo/" + file));
  assert.ok(await read("tests/test_api_health.py"));
  assert.equal((await read(".env.example")).match(/SMTP_HOST/g).length, 1);
  assert.match(await read(".gitignore"), /!\.env\.example/);
  const initialCi = await read(".github/workflows/ci.yml");
  const withRuff = {
    ...expanded,
    modules: resolveModuleDependencies([...ids, "ruff"], modules),
  };
  await updateGeneratedProject(
    target,
    parseManifest(await read(".python-project-creator.json")),
    withRuff,
    ["ruff"],
    undefined,
    false,
  );
  assert.notEqual(await read(".github/workflows/ci.yml"), initialCi);
  assert.match(await read(".github/workflows/ci.yml"), /Ruff lint/);
  await write(".github/workflows/ci.yml", "# Custom workflow\nname: Manual\n");
  await write("src/demo/api.py", "# My API\n");
  await write("docs/guides/capabilities/http-client.md", "# My notes\n");
  await apply();
  assert.equal(await read("src/demo/api.py"), "# My API\n");
  assert.equal(
    await read(".github/workflows/ci.yml"),
    "# Custom workflow\nname: Manual\n",
  );
  assert.equal(
    await read("docs/guides/capabilities/http-client.md"),
    "# My notes\n",
  );
  const snapshot = await Promise.all(
    ["pyproject.toml", ".env.example", ".gitignore", ".python-version"].map(
      read,
    ),
  );
  await apply();
  assert.deepEqual(
    await Promise.all(
      ["pyproject.toml", ".env.example", ".gitignore", ".python-version"].map(
        read,
      ),
    ),
    snapshot,
  );
  await write(
    "pyproject.toml",
    (await read("pyproject.toml")).replace(
      '"pyspark-client>=4,<5"',
      '"pyspark[sql]>=4,<5"',
    ),
  );
  await assert.rejects(apply(), /cannot share/);
  assert.equal(await read(".python-version"), "3.11.15\n");
});
test("MS02 Java checks target runtime, avoids Java for Connect and requires explicit installation choice", async () => {
  const { modules, options } = await setup();
  const original = tooling.runTarget;
  const calls = [];
  try {
    tooling.runTarget = async (...args) => {
      calls.push(args);
      throw Error("Missing Java");
    };
    options.modules = resolveModuleDependencies(["spark-connect"], modules);
    assert.equal(
      await ensureSparkRuntime(options, { kind: "windows" }, output, token),
      undefined,
    );
    assert.equal(calls.length, 0);
    options.modules = resolveModuleDependencies(["pyspark-local"], modules);
    mockVscode.window.showWarningMessage = async () => "Create files only";
    options.actions.installPackages = true;
    assert.equal(
      await ensureSparkRuntime(options, { kind: "windows" }, output, token),
      undefined,
    );
    assert.equal(options.actions.installPackages, false);
    assert.ok(!calls.some((c) => c[1] === "winget.exe"));
    mockVscode.window.showWarningMessage = async () => "Cancel";
    await assert.rejects(
      ensureSparkRuntime(options, { kind: "windows" }, output, token),
      /cancelled/,
    );
    tooling.runTarget = async (target, exe) => ({
      stdout: exe === "powershell.exe" ? "C:/Java/jdk17" : "",
      stderr: exe === "powershell.exe" ? "" : 'openjdk version "17.0.21"',
    });
    assert.equal(
      await ensureSparkRuntime(options, { kind: "windows" }, output, token),
      "C:/Java/jdk17",
    );
    assert.equal(javaMajor('openjdk version "21.0.1"'), 21);
    assert.equal(javaMajor('java version "1.8.0"'), 8);
  } finally {
    tooling.runTarget = original;
  }
});

test("Ruff excludes the Conda environment even before Git is initialized", async () => {
  const { options, modules } = await setup();
  const rendered = h.renderPyproject(
    {
      ...options,
      projectManager: "conda",
      modules: resolveModuleDependencies(["ruff"], modules),
    },
    "3.11.15",
  );
  assert.match(rendered, /extend-exclude = \["\.conda"\]/);
});

test("Java installation runs only after consent, verifies its result, and rejects older Python", async () => {
  const { options, modules } = await setup();
  options.modules = resolveModuleDependencies(["pyspark-local"], modules);
  const original = tooling.runTarget;
  const originalPrompt = mockVscode.window.showWarningMessage;
  const calls = [];
  let installed = false;
  try {
    mockVscode.window.showWarningMessage = async () => "Install Java";
    tooling.runTarget = async (target, exe, args) => {
      calls.push([exe, args]);
      if (exe === "winget.exe") {
        installed = true;
        return { stdout: "", stderr: "" };
      }
      if (!installed) return { stdout: "", stderr: "" };
      return {
        stdout: exe === "powershell.exe" ? "C:/Java/jdk17" : "",
        stderr: exe === "powershell.exe" ? "" : 'openjdk version "17.0.21"',
      };
    };
    assert.equal(
      await ensureSparkRuntime(options, { kind: "windows" }, output, token),
      "C:/Java/jdk17",
    );
    assert.equal(calls.filter(([exe]) => exe === "winget.exe").length, 1);
    const before = calls.length;
    await assert.rejects(
      ensureSparkRuntime(
        { ...options, pythonVersion: "3.10" },
        { kind: "windows" },
        output,
        token,
      ),
      /3.11/,
    );
    assert.equal(calls.length, before);
  } finally {
    tooling.runTarget = original;
    mockVscode.window.showWarningMessage = originalPrompt;
  }
});

test("Adoption can add CI without a pre-existing Python pin or creator manifest", async () => {
  const { options, modules } = await setup();
  const target = await createProjectFiles(options, "3.11.15");
  const root = target.projectPath;
  const manifest = parseManifest(
    await fs.readFile(path.join(root, ".python-project-creator.json"), "utf8"),
  );
  await fs.unlink(path.join(root, ".python-version"));
  await fs.unlink(path.join(root, ".python-project-creator.json"));
  const expanded = {
    ...options,
    modules: resolveModuleDependencies(["github-actions"], modules),
  };
  await updateGeneratedProject(
    target,
    manifest,
    expanded,
    ["github-actions"],
    undefined,
    false,
  );
  assert.equal(
    await fs.readFile(path.join(root, ".python-version"), "utf8"),
    "3.11.15\n",
  );
  assert.match(
    await fs.readFile(path.join(root, ".github/workflows/ci.yml"), "utf8"),
    /uv python install 3.11.15/,
  );
  assert.equal(
    parseManifest(
      await fs.readFile(
        path.join(root, ".python-project-creator.json"),
        "utf8",
      ),
    ).pythonResolved,
    "3.11.15",
  );
});
