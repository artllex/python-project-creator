const test = require("node:test");
const assert = require("node:assert/strict");

const {
  newlyAddedModuleIds,
  resolveModuleDependencies,
} = require("../out/moduleGraph.js");
const {
  pythonInstallArguments,
  pythonRequestKind,
  versionMatchesRequest,
} = require("../out/pythonRequest.js");
const {
  hasTomlArrayInSection,
  mergeTomlStringArrayInSection,
  readTomlStringFromSection,
} = require("../out/tomlDocument.js");

function moduleDefinition(id, requiresModules = []) {
  return {
    id,
    label: id,
    description: id,
    category: "capability",
    runtimeDependencies: [],
    devDependencies: [],
    folders: [],
    recommendedExtensions: [],
    requiresModules,
    requiresGit: false,
  };
}

test("module graph resolves transitive dependencies in registry order", () => {
  const modules = [
    moduleDefinition("jupyter"),
    moduleDefinition("quarto", ["jupyter"]),
    moduleDefinition("ruff"),
    moduleDefinition("pre-commit", ["ruff"]),
  ];

  const resolved = resolveModuleDependencies(["quarto", "pre-commit"], modules);

  assert.deepEqual(
    resolved.map((module) => module.id),
    ["jupyter", "quarto", "ruff", "pre-commit"],
  );
});

test("module graph reports only newly added transitive modules", () => {
  const modules = [
    moduleDefinition("jupyter"),
    moduleDefinition("quarto", ["jupyter"]),
  ];
  const resolved = resolveModuleDependencies(["quarto"], modules);

  assert.deepEqual(newlyAddedModuleIds(["jupyter"], resolved), ["quarto"]);
});

test("minor Python request upgrades while exact request stays pinned", () => {
  assert.equal(pythonRequestKind("3.11"), "minor");
  assert.deepEqual(pythonInstallArguments("3.11"), [
    "python",
    "install",
    "--upgrade",
    "3.11",
  ]);

  assert.equal(pythonRequestKind("3.11.8"), "exact");
  assert.deepEqual(pythonInstallArguments("3.11.8"), [
    "python",
    "install",
    "3.11.8",
  ]);
  assert.equal(versionMatchesRequest("3.11.13", "3.11"), true);
  assert.equal(versionMatchesRequest("3.11.13", "3.11.8"), false);
});

test("TOML dependency merge preserves manual extras and avoids duplicates", () => {
  const source = `[project]
name = "demo"
dependencies = [
  "pandas",
  "psycopg[binary]",
]

[dependency-groups]
dev = [
  "ruff",
]

[build-system]
requires = ["poetry-core"]
`;

  const updated = mergeTomlStringArrayInSection(
    source,
    "project",
    "dependencies",
    ["sqlalchemy", "pandas"],
  );

  assert.match(updated, /"psycopg\[binary\]"/);
  assert.match(updated, /"sqlalchemy"/);
  assert.equal((updated.match(/"pandas"/g) ?? []).length, 1);
  assert.equal(readTomlStringFromSection(updated, "project", "name"), "demo");
  assert.equal(
    hasTomlArrayInSection(updated, "dependency-groups", "dev"),
    true,
  );
});

const { buildProvisioningPolicy } = require("../out/provisioningPolicy.js");

test("provisioning policy requests Git only when setup or a hook needs it", () => {
  assert.deepEqual(
    buildProvisioningPolicy(
      ["pre-commit"],
      { initializeGit: false, installPackages: true, openInVscode: false },
      true,
    ),
    {
      configureQuarto: false,
      configurePreCommit: true,
      requireGitRuntime: true,
      installPackages: true,
    },
  );

  assert.equal(
    buildProvisioningPolicy(
      ["quarto"],
      { initializeGit: false, installPackages: false, openInVscode: false },
      false,
    ).requireGitRuntime,
    false,
  );
});

const fs = require("node:fs");
const path = require("node:path");

test("module resource registry has unique IDs and valid dependencies", () => {
  const moduleDir = path.join(__dirname, "..", "resources", "modules");
  const modules = fs
    .readdirSync(moduleDir)
    .filter((name) => name.endsWith(".json"))
    .map((name) =>
      JSON.parse(fs.readFileSync(path.join(moduleDir, name), "utf8")),
    );
  const ids = modules.map((module) => module.id);
  assert.equal(new Set(ids).size, ids.length);

  const known = new Set(ids);
  for (const module of modules) {
    for (const required of module.requiresModules) {
      assert.equal(
        known.has(required),
        true,
        `${module.id} requires unknown module ${required}`,
      );
    }
  }

  assert.throws(() => resolveModuleDependencies(ids, modules), /not both/);
  for (const excluded of ["pyspark-local", "spark-connect"])
    assert.doesNotThrow(() =>
      resolveModuleDependencies(
        ids.filter((id) => id !== excluded),
        modules,
      ),
    );
});

const {
  guideIdsForProject,
  renderGuide,
  renderGuideIndex,
} = require("../out/guideContent.js");

test("project guides include core tools and selected modules in stable order", () => {
  assert.deepEqual(guideIdsForProject(["quarto", "jupyter", "ruff"], true), [
    "project-creator",
    "libraries",
    "poetry",
    "uv-python",
    "vscode",
    "git",
    "jupyter",
    "quarto",
    "ruff",
  ]);
});

test("generated guide index links every selected guide", () => {
  const ids = guideIdsForProject(["pytest", "pre-commit", "ruff"], false);
  const index = renderGuideIndex("demo", ids);
  assert.match(index, /poetry\.md/);
  assert.match(index, /pytest\.md/);
  assert.match(index, /pre-commit\.md/);
  assert.doesNotMatch(index, /git\.md/);
});

test("tool guides contain executable quick-reference commands", () => {
  const options = {
    projectName: "demo-project",
    packageName: "demo_project",
    pythonVersion: "3.11",
  };
  const poetry = renderGuide("poetry", options);
  const quarto = renderGuide("quarto", options);
  const preCommit = renderGuide("pre-commit", options);

  assert.match(poetry, /poetry add httpx/);
  assert.match(poetry, /poetry remove httpx/);
  assert.match(quarto, /quarto render/);
  assert.match(quarto, /quarto check jupyter/);
  assert.match(preCommit, /pre-commit run --all-files/);
});

test("all template guides render for every manager and inherited DS guides are included", () => {
  const { guideDescriptor } = require("../out/guideContent");
  for (const template of [
    "minimal",
    "data-science",
    "machine-learning",
    "bayesian-marketing",
    "package",
  ]) {
    for (const manager of ["uv", "poetry", "pdm", "hatch", "conda"]) {
      const ids = guideIdsForProject([], false, manager, manager, template);
      assert.ok(ids.includes("template-" + template));
      if (["machine-learning", "bayesian-marketing"].includes(template))
        assert.ok(ids.includes("template-data-science"));
      const index = renderGuideIndex("demo", ids);
      for (const id of ids) {
        const body = renderGuide(id, {
          projectName: "demo",
          packageName: "demo",
          pythonVersion: "3.11",
          projectManager: manager,
          pythonProvider: manager,
        });
        assert.doesNotMatch(body, /\{\{\w+\}\}/);
        assert.match(body, /^# /);
        assert.ok(index.includes(guideDescriptor(id).fileName));
      }
    }
  }
});
