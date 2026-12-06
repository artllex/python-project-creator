import * as vscode from "vscode";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { stringify } from "yaml";
import { ProjectOptions } from "./models";
import { WorkspaceAccess } from "./filePlan";
import { runPrefix } from "./managerPolicy";

export function renderCi(options: ProjectOptions, python: string): string {
  if (!/^3\.\d+\.\d+$/.test(python))
    throw new Error("CI requires an exact Python pin.");
  const manager = options.projectManager ?? "poetry",
    run = runPrefix(manager);
  const selected = new Set(options.modules.map((m) => m.id));
  const steps: object[] = [
    { uses: "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1" },
  ];
  if (manager !== "conda")
    steps.push(
      { uses: "astral-sh/setup-uv@36300bab3f61b84e19f32b6bd26b7897f3c7e951" },
      { name: "Install pinned Python", run: `uv python install ${python}` },
    );
  const commands: Record<string, string> = {
    uv: `uv sync --locked --all-groups --python ${python}`,
    poetry: `uv tool install poetry\npoetry config virtualenvs.in-project true --local\npoetry env use "$(uv python find ${python})"\npoetry check --lock\npoetry sync`,
    pdm: `uv tool install pdm\npdm config --local venv.in_project true\npdm use --no-version-file "$(uv python find ${python})"\npdm lock --check\npdm sync -G :all`,
    hatch: `uv tool install 'hatch>=1.18.2'\nexport HATCH_PYTHON="$(uv python find ${python})"\ntest -f pylock.toml\nhatch dep sync\nhatch run python -m pip install --no-deps --editable .`,
    conda: `conda env create --prefix .conda --file environment.yml\nconda run --no-capture-output --prefix .conda python -m pip install --no-deps --editable .`,
  };
  if (manager === "conda")
    steps.push({
      uses: "conda-incubator/setup-miniconda@fc2d68f6413eb2d87b895e92f8584b5b94a10167",
      with: { "miniforge-version": "latest", "auto-activate-base": false },
    });
  if (selected.has("pyspark-local"))
    steps.push({
      uses: "actions/setup-java@cf277c60eb25467037889841efdb72551f06f6c3",
      with: { distribution: "temurin", "java-version": "17" },
    });
  steps.push({ name: "Install locked dependencies", run: commands[manager] });
  if (selected.has("ruff"))
    steps.push(
      { name: "Ruff lint", run: `${run} ruff check .` },
      { name: "Ruff format", run: `${run} ruff format --check .` },
    );
  if (selected.has("pytest"))
    steps.push({ name: "Tests", run: `${run} pytest` });
  if (selected.has("mypy"))
    steps.push({
      name: "Type checks",
      run: `${run} mypy src/${options.packageName}`,
    });
  if (options.template.id === "package")
    steps.push(
      { name: "Build package", run: `${run} python -m build` },
      {
        name: "Check distributions",
        run: `${run} python -m twine check dist/*`,
      },
    );
  steps.push({ name: "Check Python", run: `${run} python --version` });
  return stringify({
    name: "CI",
    on: { push: {}, pull_request: {} },
    permissions: { contents: "read" },
    jobs: {
      checks: {
        "runs-on": "ubuntu-latest",
        "timeout-minutes": 30,
        defaults: { run: { shell: "bash -el {0}" } },
        steps,
      },
    },
  });
}
const digest = (text: string) =>
  createHash("sha256").update(text).digest("hex");
export async function writeModuleAssets(
  root: vscode.Uri,
  options: ProjectOptions,
  io: WorkspaceAccess,
): Promise<void> {
  if (
    options.modules.some((m) => m.id === "pyspark-local") &&
    options.modules.some((m) => m.id === "spark-connect")
  )
    throw new Error("Choose PySpark Local or Spark Connect Client, not both.");
  const files: Record<string, string> = {};
  for (const module of options.modules) {
    if (
      [
        "rest-api",
        "http-client",
        "smtp-email",
        "pyspark-local",
        "spark-connect",
      ].includes(module.id)
    ) {
      const assets = JSON.parse(
        readFileSync(
          join(
            __dirname,
            "..",
            "resources",
            "module-assets",
            module.id + ".json",
          ),
          "utf8",
        ),
      ) as Record<string, string>;
      for (const [name, body] of Object.entries(assets))
        files[name.replaceAll("{{packageName}}", options.packageName)] =
          body.replaceAll("{{packageName}}", options.packageName);
    }
  }
  if (options.modules.some((m) => m.id === "github-actions")) {
    const pin = await io.readText(vscode.Uri.joinPath(root, ".python-version"));
    const body = renderCi(options, pin.trim());
    files[".github/workflows/ci.yml"] =
      `# ppc:ci sha256=${digest(body)}\n` + body;
  }
  for (const [name, body] of Object.entries(files)) {
    const uri = vscode.Uri.joinPath(root, name),
      exists = await io.uriExists(uri);
    if (exists) {
      const current = await io.readText(uri);
      if (name === ".github/workflows/ci.yml") {
        const match = /^# ppc:ci sha256=([a-f0-9]{64})\r?\n/.exec(current);
        if (
          !match ||
          digest(current.slice(match[0].length).replace(/\r\n/g, "\n")) !==
            match[1]
        )
          continue;
      } else if (name === ".env.example") {
        const missing = body
          .split("\n")
          .filter(
            (line) =>
              line.includes("=") &&
              !new RegExp(
                `^\\s*(?:export\\s+)?${line.split("=")[0]}\\s*=`,
                "m",
              ).test(current),
          );
        if (missing.length)
          await io.writeText(
            uri,
            current.trimEnd() + "\n" + missing.join("\n") + "\n",
          );
        continue;
      } else continue;
    }
    await io.createDirectory(
      vscode.Uri.joinPath(root, ...name.split("/").slice(0, -1)),
    );
    await io.writeText(uri, body);
  }
}
