"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.editorTaskIds = exports.editorTaskCatalog = void 0;
exports.editorTaskCatalog = [
    {
        id: "sync",
        label: "PPC: Synchronize dependencies",
        detail: "Install/synchronize declared dependencies with the chosen manager. Changes the environment; uv requires a lockfile.",
    },
    {
        id: "install-project",
        label: "PPC: Install project package",
        detail: "Hatch/Conda only: install this project in editable mode without installing extra dependencies.",
    },
    {
        id: "install-dependencies",
        label: "PPC: Install dependencies",
        detail: "Hatch/Conda only: synchronize dependencies, then install the project. Includes both prerequisite tasks.",
    },
    {
        id: "lint",
        label: "PPC: Ruff lint",
        detail: "Requires Ruff. Report Python lint violations; does not apply fixes.",
    },
    {
        id: "format-check",
        label: "PPC: Check formatting",
        detail: "Requires Ruff. Check Python formatting without changing files.",
    },
    {
        id: "format",
        label: "PPC: Format",
        detail: "Requires Ruff. Rewrite Python files using the project's formatting rules.",
    },
    {
        id: "tests",
        label: "PPC: Tests",
        detail: "Requires pytest. Run tests and the configured coverage report.",
    },
    {
        id: "types",
        label: "PPC: Type checks",
        detail: "Requires mypy. Check types in the project package without running it.",
    },
    {
        id: "build",
        label: "PPC: Build package",
        detail: "Package template only. Build distribution files in dist/.",
    },
    {
        id: "check-all",
        label: "PPC: Check all",
        detail: "Run only your selected, available lint/format/test/type checks in sequence. Omitted if no checks remain.",
    },
];
exports.editorTaskIds = exports.editorTaskCatalog.map((entry) => entry.id);
//# sourceMappingURL=editorTaskCatalog.js.map