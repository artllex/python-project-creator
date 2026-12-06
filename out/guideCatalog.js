"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.guideDescriptor = exports.guidePaths = exports.guideDescriptors = exports.guideCategories = void 0;
const moduleCatalog_1 = require("./moduleCatalog");
exports.guideCategories = {
    project: "Project",
    environment: "Environment",
    templates: "Templates",
    development: "Development",
    capabilities: "Capabilities",
};
const coreGuides = {
    "template-minimal": {
        id: "template-minimal",
        fileName: "templates/minimal.md",
        title: "Minimal",
        summary: "Write and run your first Python program.",
    },
    "template-data-science": {
        id: "template-data-science",
        fileName: "templates/data-science.md",
        title: "Data Science",
        summary: "Read and transform a small dataset.",
    },
    "template-machine-learning": {
        id: "template-machine-learning",
        fileName: "templates/machine-learning.md",
        title: "Machine Learning",
        summary: "Train and evaluate a first demonstration model.",
    },
    "template-bayesian-marketing": {
        id: "template-bayesian-marketing",
        fileName: "templates/bayesian-marketing.md",
        title: "Bayesian Marketing",
        summary: "Run a first Bayesian sampling check.",
    },
    "template-package": {
        id: "template-package",
        fileName: "templates/package.md",
        title: "Package",
        summary: "Build and validate a Python distribution.",
    },
    "project-creator": {
        id: "project-creator",
        fileName: "project/creator.md",
        title: "Using Python Project Creator",
        summary: "Create, extend, refresh and troubleshoot a project.",
    },
    pdm: {
        id: "pdm",
        fileName: "environment/pdm.md",
        title: "PDM",
        summary: "Manage the project environment and pdm.lock.",
    },
    hatch: {
        id: "hatch",
        fileName: "environment/hatch.md",
        title: "Hatch",
        summary: "Manage the Hatch environment and lock.",
    },
    conda: {
        id: "conda",
        fileName: "environment/conda.md",
        title: "Conda",
        summary: "Manage Python, native packages and environment snapshots.",
    },
    python: {
        id: "python",
        fileName: "environment/python.md",
        title: "Python",
        summary: "Inspect the selected Python provider and exact version.",
    },
    "uv-project": {
        id: "uv-project",
        fileName: "environment/uv.md",
        title: "uv",
        summary: "Manage project dependencies, lock and run with uv.",
    },
    poetry: {
        id: "poetry",
        fileName: "environment/poetry.md",
        title: "Poetry",
        summary: "Install, add, remove, inspect and run project dependencies.",
    },
    "uv-python": {
        id: "uv-python",
        fileName: "environment/uv-python.md",
        title: "uv and Python",
        summary: "Inspect the managed Python runtime and available installations.",
    },
    vscode: {
        id: "vscode",
        fileName: "project/vscode.md",
        title: "VS Code",
        summary: "Use the generated interpreter and recommended extensions.",
    },
    git: {
        id: "git",
        fileName: "project/git.md",
        title: "Git",
        summary: "Review changes, create commits and work with branches.",
    },
};
exports.guideDescriptors = {
    ...coreGuides,
    ...Object.fromEntries(moduleCatalog_1.moduleIds.map((id) => [
        id,
        {
            id,
            fileName: `${(0, moduleCatalog_1.moduleMetadata)(id).group ? "capabilities" : "development"}/${id}.md`,
            ...(0, moduleCatalog_1.moduleMetadata)(id).guide,
        },
    ])),
};
exports.guidePaths = Object.fromEntries(Object.values(exports.guideDescriptors).map((guide) => [
    guide.id === "project-creator"
        ? "project-creator.md"
        : guide.id.startsWith("template-")
            ? guide.id + ".md"
            : guide.fileName.split("/").at(-1),
    guide.fileName,
]));
const guideDescriptor = (id) => ({
    ...exports.guideDescriptors[id],
});
exports.guideDescriptor = guideDescriptor;
//# sourceMappingURL=guideCatalog.js.map