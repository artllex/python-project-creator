"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.capabilityGroups = exports.moduleMetadata = exports.moduleIds = exports.moduleCatalog = void 0;
exports.moduleCatalog = {
    "pydantic-settings": {
        guide: {
            title: "Pydantic Settings",
            summary: "Load typed application configuration from environment variables and .env files.",
        },
        group: "Code quality and tests",
        detection: { packages: ["pydantic-settings"] },
    },
    pydantic: {
        guide: {
            title: "Pydantic",
            summary: "Validate typed data and define application schemas.",
        },
        group: "Code quality and tests",
        detection: { packages: ["pydantic"] },
    },
    mlflow: {
        guide: {
            title: "MLflow",
            summary: "Track experiment parameters, metrics, artifacts and model runs; no local server is started automatically.",
        },
        group: "Reports and experiment tracking",
        detection: { packages: ["mlflow"] },
    },
    "excel-openpyxl": {
        guide: {
            title: "Excel: openpyxl",
            summary: "Read and write Excel .xlsx workbooks.",
        },
        group: "Data access",
        detection: { packages: ["openpyxl"] },
    },
    "excel-xlsxwriter": {
        guide: {
            title: "Excel: XlsxWriter",
            summary: "Create Excel .xlsx workbooks with formatting and charts.",
        },
        group: "Data access",
        detection: { packages: ["xlsxwriter"] },
    },
    "arrow-parquet": {
        guide: {
            title: "Arrow / Parquet",
            summary: "Read and write Arrow tables and Parquet files.",
        },
        group: "Data access",
        detection: { packages: ["pyarrow"] },
    },
    "plot-matplotlib": {
        guide: {
            title: "Matplotlib",
            summary: "Static charts and publication figures.",
        },
        group: "Visualisation",
        detection: { packages: ["matplotlib"] },
    },
    "plot-seaborn": {
        guide: {
            title: "Seaborn",
            summary: "Statistical charts using Matplotlib.",
        },
        group: "Visualisation",
        detection: { packages: ["seaborn"] },
    },
    "plot-plotly": {
        guide: {
            title: "Plotly",
            summary: "Interactive charts and visualisation.",
        },
        group: "Visualisation",
        detection: { packages: ["plotly"] },
    },
    "package-build": {
        guide: {
            title: "Build distributions",
            summary: "Build Python wheels and source distributions.",
        },
        group: "Package distribution",
        detection: { packages: ["build"] },
    },
    "package-publish": {
        guide: {
            title: "Check and publish distributions",
            summary: "Check distribution metadata; upload only when explicitly requested.",
        },
        group: "Package distribution",
        detection: { packages: ["twine"] },
    },
    "ai-openai": {
        guide: {
            title: "OpenAI API",
            summary: "Official OpenAI SDK; API key from environment, no automatic requests.",
        },
        group: "AI providers",
        detection: {},
    },
    "ai-gemini": {
        guide: {
            title: "Google Gemini API",
            summary: "Google Gen AI SDK; API key from environment, no automatic requests.",
        },
        group: "AI providers",
        detection: { packages: ["google-genai"] },
    },
    "ai-anthropic": {
        guide: {
            title: "Anthropic API",
            summary: "Anthropic SDK; API key from environment, no automatic requests.",
        },
        group: "AI providers",
        detection: { packages: ["anthropic"] },
    },
    "ai-azure-openai": {
        guide: {
            title: "Azure OpenAI API",
            summary: "Azure OpenAI via the OpenAI SDK; endpoint and credentials are configured separately.",
        },
        group: "AI providers",
        detection: {},
    },
    "ai-langchain": {
        guide: {
            title: "LangChain",
            summary: "Build LLM applications; provider adapters are selected from chosen AI capabilities.",
        },
        group: "AI application frameworks",
        detection: { packages: ["langchain"] },
    },
    "ai-langgraph": {
        guide: {
            title: "LangGraph",
            summary: "Stateful AI workflows and agents; no agent or model call starts at creation.",
        },
        group: "AI application frameworks",
        detection: { packages: ["langgraph"] },
    },
    "ai-llamaindex": {
        guide: {
            title: "LlamaIndex",
            summary: "Core document and retrieval framework, with provider integrations selected separately.",
        },
        group: "AI application frameworks",
        detection: { packages: ["llama-index-core"] },
    },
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
        group: "Reports and experiment tracking",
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
        group: "Reports and experiment tracking",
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
    "Reports and experiment tracking",
    "Visualisation",
    "Data access",
    "Data validation and configuration",
    "Package distribution",
    "AI application frameworks",
    "Spark processing",
    "APIs and communication",
    "AI providers",
    "Automation",
];
//# sourceMappingURL=moduleCatalog.js.map