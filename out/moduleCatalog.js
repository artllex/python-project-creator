"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.capabilityGroups = exports.moduleMetadata = exports.moduleIds = exports.moduleCatalog = void 0;
exports.moduleCatalog = {
    databricks: {
        guide: {
            title: "Databricks",
            summary: "Develop notebooks and Python code with the official Databricks extension.",
        },
        group: "Cloud platforms",
        detection: { markerFiles: ["databricks.yml"] },
    },
    "github-actions": {
        guide: {
            title: "GitHub Actions",
            summary: "CI checks selected tools without a remote requirement.",
        },
        detection: {
            workflow: true,
        },
        group: "Automation",
    },
    "http-client": {
        guide: {
            title: "HTTP API client",
            summary: "HTTPX GET client with bounded transient-error retries.",
        },
        detection: {
            allPackages: ["httpx", "tenacity"],
            pythonFile: "http_client.py",
            symbol: "get_json",
        },
        group: "APIs and communication",
        assets: true,
    },
    jupyter: {
        guide: {
            title: "Jupyter",
            summary: "Start JupyterLab and use the project kernel.",
        },
        detection: {
            packages: ["jupyterlab", "ipykernel"],
        },
        group: "Notebooks and reports",
    },
    mypy: {
        guide: {
            title: "mypy",
            summary: "Run static type checks for the source package.",
        },
        detection: {
            packages: ["mypy"],
            sections: ["tool.mypy"],
        },
    },
    "pre-commit": {
        guide: {
            title: "pre-commit",
            summary: "Install and run the generated Git hooks.",
        },
        detection: {
            packages: ["pre-commit"],
            markerFiles: [".pre-commit-config.yaml"],
        },
    },
    "pyspark-local": {
        guide: {
            title: "PySpark Local",
            summary: "Run Spark on this machine; requires compatible Java.",
        },
        detection: {
            packages: ["pyspark"],
        },
        group: "Spark processing",
        assets: true,
    },
    pytest: {
        guide: {
            title: "pytest and coverage",
            summary: "Run tests and inspect code coverage.",
        },
        detection: {
            packages: ["pytest", "pytest-cov"],
            sections: ["tool.pytest.ini_options"],
        },
    },
    quarto: {
        guide: {
            title: "Quarto",
            summary: "Preview, render and diagnose executable reports.",
        },
        detection: {
            markerFiles: ["_quarto.yml"],
        },
        group: "Notebooks and reports",
    },
    "rest-api": {
        guide: {
            title: "REST API service",
            summary: "FastAPI and uvicorn with a health endpoint.",
        },
        detection: {
            allPackages: ["fastapi", "uvicorn"],
            pythonFile: "api.py",
            symbol: "app",
        },
        group: "APIs and communication",
        assets: true,
    },
    ruff: {
        guide: {
            title: "Ruff",
            summary: "Lint, automatically fix and format Python code.",
        },
        detection: {
            packages: ["ruff"],
            sections: ["tool.ruff", "tool.ruff.lint"],
        },
    },
    "smtp-email": {
        guide: {
            title: "Email SMTP",
            summary: "Explicit TLS SMTP sending using the Python standard library.",
        },
        detection: {
            pythonFile: "email_sender.py",
            symbol: "send_email",
        },
        group: "APIs and communication",
        assets: true,
    },
    "spark-connect": {
        guide: {
            title: "Spark Connect Client",
            summary: "Connect to an existing Spark server; no local Java.",
        },
        detection: {
            packages: ["pyspark-client"],
        },
        group: "Spark processing",
        assets: true,
    },
    sqlalchemy: {
        guide: {
            title: "SQLAlchemy",
            summary: "Create database engines and add a DB-specific driver.",
        },
        detection: {
            packages: ["sqlalchemy"],
        },
        group: "Data access",
    },
};
exports.moduleIds = Object.keys(exports.moduleCatalog);
const moduleMetadata = (id) => exports.moduleCatalog[id];
exports.moduleMetadata = moduleMetadata;
exports.capabilityGroups = [
    "Cloud platforms",
    "Notebooks and reports",
    "Data access",
    "Spark processing",
    "APIs and communication",
    "Automation",
];
//# sourceMappingURL=moduleCatalog.js.map