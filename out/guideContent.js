"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.guideIdsForProject = guideIdsForProject;
exports.guideDescriptor = guideDescriptor;
exports.renderGuideIndex = renderGuideIndex;
exports.renderGuide = renderGuide;
const guideTemplates_1 = require("./guideTemplates");
const managerPolicy_1 = require("./managerPolicy");
const managerGuideContent_1 = require("./managerGuideContent");
const CORE_GUIDE_IDS = ["poetry", "uv-python", "vscode"];
const MODULE_GUIDE_ORDER = [
    "jupyter",
    "quarto",
    "sqlalchemy",
    "ruff",
    "pytest",
    "mypy",
    "pre-commit",
];
const GUIDE_DESCRIPTORS = {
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
function guideIdsForProject(moduleIds, includeGit, manager = "poetry", provider = "uv") {
    const selected = new Set(moduleIds);
    return [
        ...CORE_GUIDE_IDS.map((id) => id === "poetry"
            ? (manager === "uv" ? "uv-project" : manager)
            : id === "uv-python" && provider !== "uv"
                ? "python"
                : id),
        ...(includeGit ? ["git"] : []),
        ...MODULE_GUIDE_ORDER.filter((id) => selected.has(id)),
    ];
}
function guideDescriptor(id) {
    return GUIDE_DESCRIPTORS[id];
}
function renderGuideIndex(projectName, guideIds) {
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
function renderGuide(id, options) {
    if (id === "python" || id === "uv-python")
        return (0, managerGuideContent_1.pythonGuide)(options);
    const manager = options.projectManager ?? "poetry";
    const folder = (0, managerPolicy_1.environmentFolder)(manager);
    return (0, guideTemplates_1.renderGuideTemplate)(id, {
        projectName: options.projectName,
        packageName: options.packageName,
        run: (0, managerPolicy_1.runPrefix)(manager),
        install: (0, managerPolicy_1.installCommand)(manager),
        environmentFolder: folder,
        windowsPython: folder + (manager === "conda" ? "\\python.exe" : "\\Scripts\\python.exe"),
        linuxPython: folder + "/bin/python",
        pythonAndManager: "Python, " + (0, managerPolicy_1.managerLabel)(manager),
        addPsycopg: (0, managerPolicy_1.addDependencyCommand)(manager, '"psycopg[binary]"'),
        addPyodbc: (0, managerPolicy_1.addDependencyCommand)(manager, "pyodbc"),
        addPymysql: (0, managerPolicy_1.addDependencyCommand)(manager, "pymysql"),
    });
}
//# sourceMappingURL=guideContent.js.map