import { renderGuideTemplate } from "./guideTemplates";
import {
  runPrefix,
  managerLabel,
  installCommand,
  environmentFolder,
  addDependencyCommand,
} from "./managerPolicy";
import { pythonGuide, GuideOptions } from "./managerGuideContent";
import type { ModuleId } from "./models";

export type GuideId =
  | "uv-project"
  | "pdm"
  | "hatch"
  | "conda"
  | "python"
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
  pdm: {
    id: "pdm",
    fileName: "pdm.md",
    title: "PDM",
    summary: "Manage the project environment and pdm.lock.",
  },
  hatch: {
    id: "hatch",
    fileName: "hatch.md",
    title: "Hatch",
    summary: "Manage the Hatch environment and lock.",
  },
  conda: {
    id: "conda",
    fileName: "conda.md",
    title: "Conda",
    summary: "Manage Python, native packages and environment snapshots.",
  },
  python: {
    id: "python",
    fileName: "python.md",
    title: "Python",
    summary: "Inspect the selected Python provider and exact version.",
  },
  "uv-project": {
    id: "uv-project",
    fileName: "uv.md",
    title: "uv",
    summary: "Manage project dependencies, lock and run with uv.",
  },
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
  provider: import("./models").PythonProvider = "uv",
): GuideId[] {
  const selected = new Set(moduleIds);
  return [
    ...CORE_GUIDE_IDS.map((id) =>
      id === "poetry"
        ? ((manager === "uv" ? "uv-project" : manager) as GuideId)
        : id === "uv-python" && provider !== "uv"
          ? "python"
          : id,
    ),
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

export function renderGuide(id: GuideId, options: GuideOptions): string {
  if (id === "python" || id === "uv-python") return pythonGuide(options);
  const manager = options.projectManager ?? "poetry";
  const folder = environmentFolder(manager);
  return renderGuideTemplate(id, {
    projectName: options.projectName,
    packageName: options.packageName,
    run: runPrefix(manager),
    install: installCommand(manager),
    environmentFolder: folder,
    windowsPython:
      folder + (manager === "conda" ? "\\python.exe" : "\\Scripts\\python.exe"),
    linuxPython: folder + "/bin/python",
    pythonAndManager: "Python, " + managerLabel(manager),
    addPsycopg: addDependencyCommand(manager, '"psycopg[binary]"'),
    addPyodbc: addDependencyCommand(manager, "pyodbc"),
    addPymysql: addDependencyCommand(manager, "pymysql"),
  });
}
