"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.guidePaths = void 0;
exports.guideIdsForProject = guideIdsForProject;
exports.guideDescriptor = guideDescriptor;
exports.renderGuideIndex = renderGuideIndex;
exports.renderGuide = renderGuide;
const guideTemplates_1 = require("./guideTemplates");
const managerPolicy_1 = require("./managerPolicy");
const managerGuideContent_1 = require("./managerGuideContent");
const CORE_GUIDE_IDS = ["poetry", "uv-python", "vscode"];
const MODULE_GUIDE_ORDER = [
    "github-actions",
    "pyspark-local",
    "spark-connect",
    "rest-api",
    "http-client",
    "smtp-email",
    "jupyter",
    "quarto",
    "sqlalchemy",
    "ruff",
    "pytest",
    "mypy",
    "pre-commit",
];
const GUIDE_DESCRIPTORS = {
    "github-actions": {
        id: "github-actions",
        fileName: "github-actions.md",
        title: "GitHub Actions",
        summary: "CI checks selected tools without a remote requirement.",
    },
    "pyspark-local": {
        id: "pyspark-local",
        fileName: "pyspark-local.md",
        title: "PySpark Local",
        summary: "Run Spark on this machine; requires compatible Java.",
    },
    "spark-connect": {
        id: "spark-connect",
        fileName: "spark-connect.md",
        title: "Spark Connect Client",
        summary: "Connect to an existing Spark server; no local Java.",
    },
    "rest-api": {
        id: "rest-api",
        fileName: "rest-api.md",
        title: "REST API service",
        summary: "FastAPI and uvicorn with a health endpoint.",
    },
    "http-client": {
        id: "http-client",
        fileName: "http-client.md",
        title: "HTTP API client",
        summary: "HTTPX GET client with bounded transient-error retries.",
    },
    "smtp-email": {
        id: "smtp-email",
        fileName: "smtp-email.md",
        title: "Email SMTP",
        summary: "Explicit TLS SMTP sending using the Python standard library.",
    },
    "template-minimal": {
        id: "template-minimal",
        fileName: "template-minimal.md",
        title: "Minimal",
        summary: "Practical workflow for this project.",
    },
    "template-data-science": {
        id: "template-data-science",
        fileName: "template-data-science.md",
        title: "Data Science",
        summary: "Practical workflow for this project.",
    },
    "template-machine-learning": {
        id: "template-machine-learning",
        fileName: "template-machine-learning.md",
        title: "Machine Learning",
        summary: "Practical workflow for this project.",
    },
    "template-bayesian-marketing": {
        id: "template-bayesian-marketing",
        fileName: "template-bayesian-marketing.md",
        title: "Bayesian Marketing",
        summary: "Practical workflow for this project.",
    },
    "template-package": {
        id: "template-package",
        fileName: "template-package.md",
        title: "Package",
        summary: "Practical workflow for this project.",
    },
    "project-creator": {
        id: "project-creator",
        fileName: "project-creator.md",
        title: "Using Python Project Creator",
        summary: "Practical workflow for this project.",
    },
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
function guideIdsForProject(moduleIds, includeGit, manager = "poetry", provider = "uv", templateId) {
    const selected = new Set(moduleIds);
    const domainGuides = [];
    if (templateId &&
        [
            "minimal",
            "data-science",
            "machine-learning",
            "bayesian-marketing",
            "package",
        ].includes(templateId)) {
        if (["machine-learning", "bayesian-marketing"].includes(templateId))
            domainGuides.push("template-data-science");
        domainGuides.push(("template-" + templateId));
    }
    return [
        "project-creator",
        ...domainGuides,
        ...CORE_GUIDE_IDS.map((id) => id === "poetry"
            ? (manager === "uv" ? "uv-project" : manager)
            : id === "uv-python" && provider !== "uv"
                ? "python"
                : id),
        ...(includeGit ? ["git"] : []),
        ...MODULE_GUIDE_ORDER.filter((id) => selected.has(id)),
    ];
}
exports.guidePaths = {
    "github-actions.md": "capabilities/github-actions.md",
    "pyspark-local.md": "capabilities/pyspark-local.md",
    "spark-connect.md": "capabilities/spark-connect.md",
    "rest-api.md": "capabilities/rest-api.md",
    "http-client.md": "capabilities/http-client.md",
    "smtp-email.md": "capabilities/smtp-email.md",
    "project-creator.md": "project/creator.md",
    "vscode.md": "project/vscode.md",
    "git.md": "project/git.md",
    "python.md": "environment/python.md",
    "uv-python.md": "environment/uv-python.md",
    "uv.md": "environment/uv.md",
    "poetry.md": "environment/poetry.md",
    "pdm.md": "environment/pdm.md",
    "hatch.md": "environment/hatch.md",
    "conda.md": "environment/conda.md",
    "template-minimal.md": "templates/minimal.md",
    "template-data-science.md": "templates/data-science.md",
    "template-machine-learning.md": "templates/machine-learning.md",
    "template-bayesian-marketing.md": "templates/bayesian-marketing.md",
    "template-package.md": "templates/package.md",
    "ruff.md": "development/ruff.md",
    "pytest.md": "development/pytest.md",
    "mypy.md": "development/mypy.md",
    "pre-commit.md": "development/pre-commit.md",
    "jupyter.md": "capabilities/jupyter.md",
    "quarto.md": "capabilities/quarto.md",
    "sqlalchemy.md": "capabilities/sqlalchemy.md",
};
function guideDescriptor(id) {
    const guide = GUIDE_DESCRIPTORS[id];
    return { ...guide, fileName: exports.guidePaths[guide.fileName] };
}
function renderGuideIndex(projectName, guideIds) {
    const categories = {
        project: "Project",
        environment: "Environment",
        templates: "Templates",
        development: "Development",
        capabilities: "Capabilities",
    };
    const links = Object.entries(categories)
        .flatMap(([folder, title]) => {
        const guides = guideIds
            .map(guideDescriptor)
            .filter((guide) => guide.fileName.startsWith(folder + "/"));
        return guides.length
            ? [
                `## ${title}\n\n` +
                    guides
                        .map((guide) => `- [${guide.title}](./${guide.fileName}) � ${guide.summary}`)
                        .join("\n"),
            ]
            : [];
    })
        .join("\n\n");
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