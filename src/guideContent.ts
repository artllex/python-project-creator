import { managerGuide, pythonGuide, adaptGuide, GuideOptions } from "./managerGuideContent";
import type { ModuleId, ProjectOptions } from "./models";

export type GuideId =
  | "uv-project"
  | "pdm" | "hatch" | "conda" | "python"
  | "poetry"
  | "uv-python"
  | "vscode"
  | "git"
  | ModuleId;

export interface GuideDescriptor {
  id: GuideId;
  fileName: string;
  title: string;
  summary: string;
}

const CORE_GUIDE_IDS: GuideId[] = ["poetry", "uv-python", "vscode"];
const MODULE_GUIDE_ORDER: ModuleId[] = [
  "jupyter",
  "quarto",
  "sqlalchemy",
  "ruff",
  "pytest",
  "mypy",
  "pre-commit",
];

const GUIDE_DESCRIPTORS: Record<GuideId, GuideDescriptor> = {
  pdm:{id:"pdm",fileName:"pdm.md",title:"PDM",summary:"Manage the project environment and pdm.lock."},
  hatch:{id:"hatch",fileName:"hatch.md",title:"Hatch",summary:"Manage the Hatch environment and lock."},
  conda:{id:"conda",fileName:"conda.md",title:"Conda",summary:"Manage Python, native packages and environment snapshots."},
  python:{id:"python",fileName:"python.md",title:"Python",summary:"Inspect the selected Python provider and exact version."},
  "uv-project": {id:"uv-project",fileName:"uv.md",title:"uv",summary:"Manage project dependencies, lock and run with uv."},
  poetry: {
    id: "poetry",
    fileName: "poetry.md",
    title: "Poetry",
    summary: "Install, add, remove, inspect and run project dependencies.",
  },
  "uv-python": {
    id: "uv-python",
    fileName: "uv-python.md",
    title: "uv and Python",
    summary: "Inspect the managed Python runtime and available installations.",
  },
  vscode: {
    id: "vscode",
    fileName: "vscode.md",
    title: "VS Code",
    summary: "Use the generated interpreter and recommended extensions.",
  },
  git: {
    id: "git",
    fileName: "git.md",
    title: "Git",
    summary: "Review changes, create commits and work with branches.",
  },
  jupyter: {
    id: "jupyter",
    fileName: "jupyter.md",
    title: "Jupyter",
    summary: "Start JupyterLab and use the project kernel.",
  },
  quarto: {
    id: "quarto",
    fileName: "quarto.md",
    title: "Quarto",
    summary: "Preview, render and diagnose executable reports.",
  },
  sqlalchemy: {
    id: "sqlalchemy",
    fileName: "sqlalchemy.md",
    title: "SQLAlchemy",
    summary: "Create database engines and add a DB-specific driver.",
  },
  ruff: {
    id: "ruff",
    fileName: "ruff.md",
    title: "Ruff",
    summary: "Lint, automatically fix and format Python code.",
  },
  pytest: {
    id: "pytest",
    fileName: "pytest.md",
    title: "pytest and coverage",
    summary: "Run tests and inspect code coverage.",
  },
  mypy: {
    id: "mypy",
    fileName: "mypy.md",
    title: "mypy",
    summary: "Run static type checks for the source package.",
  },
  "pre-commit": {
    id: "pre-commit",
    fileName: "pre-commit.md",
    title: "pre-commit",
    summary: "Install and run the generated Git hooks.",
  },
};

export function guideIdsForProject(
  moduleIds: readonly ModuleId[],
  includeGit: boolean,
  manager: import("./models").ProjectManager = "poetry",
  provider:import("./models").PythonProvider = "uv",
): GuideId[] {
  const selected = new Set(moduleIds);
  return [
    ...CORE_GUIDE_IDS.map(id=>id === "poetry" ? (manager === "uv" ? "uv-project" : manager) as GuideId : id === "uv-python" && provider !== "uv" ? "python" : id),
    ...(includeGit ? (["git"] as GuideId[]) : []),
    ...MODULE_GUIDE_ORDER.filter((id) => selected.has(id)),
  ];
}

export function guideDescriptor(id: GuideId): GuideDescriptor {
  return GUIDE_DESCRIPTORS[id];
}

export function renderGuideIndex(
  projectName: string,
  guideIds: readonly GuideId[],
): string {
  const links = guideIds
    .map((id) => {
      const guide = guideDescriptor(id);
      return `- [${guide.title}](./${guide.fileName}) — ${guide.summary}`;
    })
    .join("\n");

  return `# Project guides

Quick-reference documentation generated for **${projectName}**.

${links}

These files describe the generator-managed setup. They are intentionally short
and do not replace the full documentation of each tool.
`;
}

export function renderGuide(
  id: GuideId,
  options: GuideOptions,
): string {
  if(id === "uv-project") return managerGuide("uv");
  if(id === "pdm" || id === "hatch" || id === "conda") return managerGuide(id);
  if(id === "python" || id === "uv-python") return pythonGuide(options);
  const selectedManager = options.projectManager ?? "poetry";
  if(selectedManager !== "poetry") return adaptGuide(renderGuide(id,{...options,projectManager:"poetry"}),selectedManager);
  switch (id) {
    case "poetry":
      return renderPoetryGuide(options);

    case "vscode":
      return renderVscodeGuide();
    case "git":
      return renderGitGuide();
    case "jupyter":
      return renderJupyterGuide();
    case "quarto":
      return renderQuartoGuide();
    case "sqlalchemy":
      return renderSqlAlchemyGuide();
    case "ruff":
      return renderRuffGuide();
    case "pytest":
      return renderPytestGuide(options.packageName);
    case "mypy":
      return renderMypyGuide(options.packageName);
    case "pre-commit":
      return renderPreCommitGuide();
  }
}

function heading(title: string): string {
  return `# ${title}\n\nThis is a compact quick reference for the configuration generated in this project.\n`;
}

function renderPoetryGuide(
  options: Pick<ProjectOptions, "projectName" | "packageName">,
): string {
  return `${heading("Poetry")}
Poetry manages the local \`.venv\`, project dependencies and \`poetry.lock\` for
**${options.projectName}**. Run commands from the directory containing
\`pyproject.toml\`.

## Install or synchronise the environment

\`\`\`bash
poetry install
\`\`\`

## Add dependencies

\`\`\`bash
poetry add pandas
poetry add "psycopg[binary]"
poetry add --group dev hypothesis
\`\`\`

## Remove or update dependencies

\`\`\`bash
poetry remove pandas
poetry update
poetry update pandas
\`\`\`

## Inspect the environment and dependency graph

\`\`\`bash
poetry show
poetry show --tree
poetry env info
poetry env list
\`\`\`

## Run commands inside the project environment

\`\`\`bash
poetry run python --version
poetry run python -c "import ${options.packageName}; print(${options.packageName}.__name__)"
poetry run <command>
\`\`\`

## Lock and validate metadata

\`\`\`bash
poetry lock
poetry check
\`\`\`

Prefer \`poetry add\` and \`poetry remove\` over manually editing dependency
arrays because Poetry updates both \`pyproject.toml\` and \`poetry.lock\`.
`;
}

function renderUvGuide(
  options: Pick<ProjectOptions, "pythonVersion">,
): string {
  return `${heading("uv and Python")}
The generator uses uv to install and locate Python. The resolved exact patch is
stored in \`.python-version\`; the original request was \`${options.pythonVersion}\`.

## Inspect uv and installed Python versions

\`\`\`bash
uv --version
uv python list
uv python list --only-installed
uv python find
\`\`\`

## Install another Python line or an exact patch

\`\`\`bash
uv python install 3.12
uv python install 3.12.4
\`\`\`

## Inspect the version pinned for this directory

\`\`\`bash
cat .python-version
uv python find "$(cat .python-version)"
\`\`\`

On PowerShell, use:

\`\`\`powershell
Get-Content .python-version
uv python find (Get-Content .python-version)
\`\`\`

Changing \`.python-version\` alone does not rebuild the Poetry environment. After
changing Python, point Poetry at the intended interpreter and run
\`poetry install\` again.
`;
}

function renderVscodeGuide(): string {
  return `${heading("VS Code")}
The workspace configuration points VS Code at the project-local \`.venv\` and
recommends extensions appropriate for the selected modules.

## Windows and WSL locations

For WSL projects, open the folder through Remote WSL so Python, Poetry and
extensions run in the intended environment. Windows and WSL tool installations
are independent. If VS Code blocks access to a WSL UNC path, review the
\`security.allowedUNCHosts\` setting and allow only the WSL host you intend
to use (for example \`wsl.localhost\`). The creator does not change this
security setting automatically.

## Select the interpreter manually

1. Open the Command Palette.
2. Run \`Python: Select Interpreter\`.
3. Select the interpreter inside \`.venv\`.

Expected locations:

\`\`\`text
Windows: .venv\\Scripts\\python.exe
WSL/Linux: .venv/bin/python
\`\`\`

## Review recommended extensions

Open the Extensions view and search for \`@recommended\`. Recommendations are
stored in \`.vscode/extensions.json\`.

## Recreate a missing environment

\`\`\`bash
poetry install
\`\`\`

Then reload the VS Code window if the interpreter is not detected immediately.
`;
}

function renderGitGuide(): string {
  return `${heading("Git")}
## Inspect and record changes

\`\`\`bash
git status
git diff
git add .
git commit -m "Describe the change"
\`\`\`

## Inspect history

\`\`\`bash
git log --oneline --decorate --graph --all
git show
\`\`\`

## Work with branches

\`\`\`bash
git branch
git switch -c feature/example
git switch main
\`\`\`

## Connect a remote repository

\`\`\`bash
git remote add origin <repository-url>
git branch --show-current
git push -u origin <branch-name>
\`\`\`

Before committing, check \`git status\` and confirm that secrets, local data and
\`.env\` files are not staged.
`;
}

function renderJupyterGuide(): string {
  return `${heading("Jupyter")}
The project includes JupyterLab, an IPython kernel and a \`notebooks/\` directory.

## Start JupyterLab

\`\`\`bash
poetry run jupyter lab
\`\`\`

## Inspect available kernels

\`\`\`bash
poetry run jupyter kernelspec list
\`\`\`

## Confirm the kernel environment

Run this in a notebook cell:

\`\`\`python
import sys

print(sys.executable)
print(sys.version)
\`\`\`

The executable should point into the project's \`.venv\`. In VS Code, use the
kernel selector in the notebook toolbar if another interpreter is active.
`;
}

function renderQuartoGuide(): string {
  return `${heading("Quarto")}
Quarto configuration is stored in \`_quarto.yml\`. The starter report is
\`reports/index.qmd\`, and rendered output is written to \`_output/\`.

## Preview while editing

\`\`\`bash
quarto preview
\`\`\`

## Render the whole project or one document

\`\`\`bash
quarto render
quarto render reports/index.qmd
\`\`\`

## Check the Python/Jupyter integration

\`\`\`bash
quarto check jupyter
\`\`\`

If Quarto uses the wrong Python executable, verify \`QUARTO_PYTHON\` in the
integrated terminal and confirm that \`.vscode/settings.json\` points to the
project's \`.venv\`.
`;
}

function renderSqlAlchemyGuide(): string {
  return `${heading("SQLAlchemy")}
SQLAlchemy provides the database toolkit and dialect layer. A driver for the
selected database must still be installed separately.

## Minimal SQLite example

\`\`\`python
from sqlalchemy import create_engine, text

engine = create_engine("sqlite:///example.db")

with engine.begin() as connection:
    connection.execute(text("CREATE TABLE IF NOT EXISTS demo (value INTEGER)"))
    connection.execute(text("INSERT INTO demo (value) VALUES (:value)"), {"value": 1})

with engine.connect() as connection:
    rows = connection.execute(text("SELECT value FROM demo")).all()
    print(rows)
\`\`\`

## Add a database-specific Python driver

\`\`\`bash
poetry add pyodbc
poetry add "psycopg[binary]"
poetry add pymysql
\`\`\`

Typical SQLAlchemy URL prefixes include \`mssql+pyodbc://\`,
\`postgresql+psycopg://\`, \`mysql+pymysql://\` and \`sqlite:///\`.
Do not commit credentials; load connection settings from environment variables
or another secrets mechanism.
`;
}

function renderRuffGuide(): string {
  return `${heading("Ruff")}
Ruff configuration is stored in \`pyproject.toml\`.

## Check code

\`\`\`bash
poetry run ruff check .
\`\`\`

## Apply safe automatic fixes

\`\`\`bash
poetry run ruff check --fix .
\`\`\`

## Format code or verify formatting

\`\`\`bash
poetry run ruff format .
poetry run ruff format --check .
\`\`\`

VS Code is configured to use Ruff as the Python formatter when this module is
selected.
`;
}

function renderPytestGuide(packageName: string): string {
  return `${heading("pytest and coverage")}
The generated smoke test is \`tests/test_smoke.py\`. Test configuration is stored
in \`pyproject.toml\`.

## Run all tests

\`\`\`bash
poetry run pytest
\`\`\`

## Run one file or one test

\`\`\`bash
poetry run pytest tests/test_smoke.py
poetry run pytest tests/test_smoke.py::test_package_imports
\`\`\`

## Generate an HTML coverage report

\`\`\`bash
poetry run pytest --cov=${packageName} --cov-report=html
\`\`\`

Open \`htmlcov/index.html\` to inspect uncovered lines. Add new tests under
\`tests/\` and name files \`test_*.py\`.
`;
}

function renderMypyGuide(packageName: string): string {
  return `${heading("mypy")}
Static type-checking configuration is stored in \`pyproject.toml\`.

## Check the source package

\`\`\`bash
poetry run mypy src/${packageName}
\`\`\`

## Check one file

\`\`\`bash
poetry run mypy src/${packageName}/module.py
\`\`\`

Use annotations on public functions and important data structures. The generated
configuration intentionally tolerates missing type information in third-party
libraries while still checking your own function bodies.
`;
}

function renderPreCommitGuide(): string {
  return `${heading("pre-commit")}
Hook definitions are stored in \`.pre-commit-config.yaml\`. The generated hooks
run Ruff checks and formatting before a commit is created. New hooks invoke\nthe project-local Python (or native Ruff in Conda), so the manager CLI need not be on Git's PATH.\nThe relative interpreter path matches the selected Windows or WSL environment.\nExisting hand-written hook configurations are preserved.

## Install the hook in an existing Git repository

\`\`\`bash
poetry run pre-commit install
\`\`\`

## Run hooks against all files

\`\`\`bash
poetry run pre-commit run --all-files
\`\`\`

## Clean hook caches or remove the installed hook

\`\`\`bash
poetry run pre-commit clean
poetry run pre-commit uninstall
\`\`\`

A failed hook can modify files. Review the changes, stage them again and rerun
the commit.
`;
}
