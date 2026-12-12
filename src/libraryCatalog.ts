import type { ModuleId } from "./moduleCatalog";
export const libraryGroups = [
  {
    id: "wrangling",
    label: "Data preparation and numerical computing",
    detail: "Numerical operations, cleaning, joining and reshaping data.",
  },
  {
    id: "data-access",
    label: "Data access and file formats",
    detail: "Databases, Excel, Arrow and Parquet.",
  },
  {
    id: "statistics",
    label: "Statistical estimation and tests",
    detail:
      "Regression, additive models, statistical tests and multiple comparisons.",
  },
  {
    id: "econometrics",
    label: "Specialised econometrics",
    detail:
      "Panel models, fixed effects, instrumental variables and multi-equation systems.",
  },
  {
    id: "bayesian",
    label: "Bayesian modelling",
    detail: "Bayesian models, posterior analysis and Stan interfaces.",
  },
  {
    id: "optimisation",
    label: "Linear and mathematical optimisation",
    detail: "Model optimisation problems and select a solver.",
  },
  {
    id: "survival",
    label: "Survival and duration models",
    detail: "Time-to-event models and censored observations.",
  },
  {
    id: "ml",
    label: "ML: models",
    detail: "Classical estimators and gradient-boosting libraries.",
  },
  {
    id: "ml-tools",
    label: "ML: tuning and interpretation",
    detail:
      "Hyperparameter tuning, model explanations and imbalanced-class learning.",
  },
  {
    id: "deep-learning",
    label: "Deep Learning",
    detail:
      "Choose the numerical framework and optional vision/audio libraries.",
  },
  {
    id: "generative-ai",
    label: "Generative AI",
    detail:
      "Local model architectures, pipelines, datasets and weights tooling.",
  },
  {
    id: "llm-app",
    label: "LLM application foundations",
    detail:
      "Configuration, schemas and HTTP communication; choose providers in capabilities.",
  },
  {
    id: "automl",
    label: "AutoML",
    detail: "Automate model comparison and training workflows.",
  },
  {
    id: "visualisation",
    label: "Visualisation",
    detail: "Static, statistical and interactive charts.",
  },
  {
    id: "packaging",
    label: "Python package distribution",
    detail:
      "Optional development tools for building and checking distributions.",
  },
] as const;
export interface LibraryDefinition {
  id: string;
  label: string;
  group: (typeof libraryGroups)[number]["id"];
  detail: string;
  requirement?: string;
  dev?: boolean;
  moduleId?: ModuleId;
  capabilityId?: ModuleId;
}
export const libraryCatalog: readonly LibraryDefinition[] = [
  {
    id: "scikit-posthocs",
    label: "scikit-posthocs",
    group: "statistics",
    detail: "Post-hoc tests and multiple comparisons.",
  },
  {
    id: "pygam",
    label: "pyGAM",
    group: "statistics",
    detail:
      "Generalized additive models (GAM), smooth effects and penalised splines.",
  },
  {
    id: "linearmodels",
    label: "linearmodels",
    group: "econometrics",
    detail:
      "Fixed effects, panel models, IV/2SLS/GMM and multi-equation systems: SUR, 3SLS and system GMM.",
  },
  {
    id: "arch",
    label: "arch",
    group: "econometrics",
    detail:
      "ARCH/GARCH volatility, financial time series, unit roots and cointegration.",
  },
  {
    id: "cmdstanpy",
    label: "Stan — CmdStanPy",
    group: "bayesian",
    detail:
      "Python interface to Stan. Running models also requires CmdStan and a compatible C++/Make toolchain; these are not installed automatically.",
  },
  {
    id: "pulp",
    label: "PuLP + HiGHS",
    group: "optimisation",
    detail:
      "Linear and mixed-integer programming, with the HiGHS solver dependency included.",
    requirement: "pulp[highs]",
  },
  {
    id: "lifelines",
    label: "lifelines",
    group: "survival",
    detail:
      "Duration and survival analysis: Cox, AFT and censored observations.",
  },
  {
    id: "scikit-survival",
    label: "scikit-survival",
    group: "survival",
    detail:
      "Survival models including penalised Cox models and survival forests.",
  },
  {
    id: "langchain",
    label: "LangChain",
    group: "llm-app",
    moduleId: "ai-langchain",
    detail:
      "LLM application framework; provider adapters follow the selected API providers.",
  },
  {
    id: "langgraph",
    label: "LangGraph",
    group: "llm-app",
    moduleId: "ai-langgraph",
    detail: "Stateful AI workflows and agents.",
  },
  {
    id: "llama-index-core",
    label: "LlamaIndex",
    group: "llm-app",
    moduleId: "ai-llamaindex",
    detail:
      "Document indexing and retrieval applications; provider integrations are selected separately.",
  },
  {
    id: "h2o",
    label: "H2O AutoML",
    group: "automl",
    detail:
      "H2O-3 AutoML; requires a supported Java runtime. No H2O cluster starts at creation.",
  },
  {
    id: "torch",
    label: "PyTorch",
    group: "deep-learning",
    detail:
      "Tensor and neural-network framework; CPU/CUDA distribution is configured separately.",
  },
  {
    id: "torchvision",
    label: "torchvision",
    group: "deep-learning",
    detail: "PyTorch computer vision utilities; requires PyTorch.",
  },
  {
    id: "torchaudio",
    label: "torchaudio",
    group: "deep-learning",
    detail: "PyTorch audio utilities; requires PyTorch.",
  },
  {
    id: "tensorflow",
    label: "TensorFlow",
    group: "deep-learning",
    detail:
      "TensorFlow framework. Native Windows GPU is unsupported in current releases; use WSL for CUDA.",
  },
  {
    id: "keras",
    label: "Keras",
    group: "deep-learning",
    detail:
      "High-level neural-network API; choose TensorFlow, PyTorch or JAX backend.",
  },
  {
    id: "jax",
    label: "JAX",
    group: "deep-learning",
    detail:
      "Numerical transformations and differentiation; CPU setup in this creator.",
  },
  {
    id: "transformers",
    label: "Transformers",
    group: "generative-ai",
    detail:
      "Transformer model architectures; model weights are not downloaded at creation.",
  },
  {
    id: "diffusers",
    label: "Diffusers",
    group: "generative-ai",
    detail: "Diffusion model pipelines; uses PyTorch in this creator.",
  },
  {
    id: "accelerate",
    label: "Accelerate",
    group: "generative-ai",
    detail: "Tools for PyTorch execution and device handling.",
  },
  {
    id: "safetensors",
    label: "Safetensors",
    group: "generative-ai",
    detail: "Read and write model tensor weights.",
  },
  {
    id: "datasets",
    label: "Datasets",
    group: "generative-ai",
    detail:
      "Dataset loading and transformations; no datasets are fetched at creation.",
  },
  {
    id: "huggingface-hub",
    label: "Hugging Face Hub",
    group: "generative-ai",
    detail:
      "Model and dataset repository client; no automatic login or downloads.",
  },
  {
    id: "tensorboard",
    label: "TensorBoard",
    group: "ml-tools",
    detail: "Inspect training logs; no dashboard is started automatically.",
  },
  {
    id: "pydantic",
    capabilityId: "pydantic",
    label: "Pydantic",
    group: "llm-app",
    detail: "Typed schemas and data validation.",
  },
  {
    id: "pydantic-settings",
    capabilityId: "pydantic-settings",
    label: "Pydantic Settings",
    group: "llm-app",
    detail: "Application settings from environment variables.",
  },
  {
    id: "httpx",
    label: "HTTPX",
    group: "llm-app",
    detail: "HTTP client for application APIs.",
  },
  {
    id: "tenacity",
    label: "Tenacity",
    group: "llm-app",
    detail: "Controlled retries for transient errors.",
  },

  {
    id: "numpy",
    label: "NumPy",
    group: "wrangling",
    detail: "Arrays, linear algebra and numerical operations.",
  },
  {
    id: "scipy",
    label: "SciPy",
    group: "wrangling",
    detail: "Scientific algorithms, statistics, tests and optimisation.",
  },
  {
    id: "pandas",
    label: "pandas",
    group: "wrangling",
    detail: "Read, clean, join and analyse tabular data.",
  },
  {
    id: "polars",
    label: "Polars",
    group: "wrangling",
    detail:
      "DataFrames, expressions and lazy queries for tabular data. Can coexist with pandas.",
  },
  {
    id: "sqlalchemy",
    capabilityId: "sqlalchemy",
    label: "SQLAlchemy",
    group: "data-access",
    detail:
      "Database access and SQL toolkit. Includes its capability guide; database drivers remain separate.",
    moduleId: "sqlalchemy",
  },
  {
    id: "openpyxl",
    capabilityId: "excel-openpyxl",
    label: "openpyxl",
    group: "data-access",
    detail: "Read and write Excel .xlsx files.",
  },
  {
    id: "pyarrow",
    capabilityId: "arrow-parquet",
    label: "PyArrow",
    group: "data-access",
    detail: "Arrow tables and Parquet file formats.",
  },
  {
    id: "statsmodels",
    label: "statsmodels",
    group: "statistics",
    detail:
      "OLS/WLS/GLS, GLM, GAM, robust/quantile and mixed models, tests, time series, VAR/VECM and diagnostics.",
  },
  {
    id: "pymc",
    label: "PyMC",
    group: "bayesian",
    detail: "Define and sample probabilistic Bayesian models.",
  },
  {
    id: "arviz",
    label: "ArviZ",
    group: "bayesian",
    detail: "Summaries and diagnostics of Bayesian inference.",
  },
  {
    id: "pymc-marketing",
    label: "PyMC-Marketing",
    group: "bayesian",
    detail:
      "Marketing mix and customer lifetime models; current releases need Python 3.12+.",
  },
  {
    id: "scikit-learn",
    label: "scikit-learn",
    group: "ml",
    detail: "Classical ML, preprocessing, model selection and evaluation.",
  },
  {
    id: "xgboost",
    label: "XGBoost",
    group: "ml",
    detail: "Gradient-boosted decision trees using XGBoost.",
  },
  {
    id: "lightgbm",
    label: "LightGBM",
    group: "ml",
    detail: "Gradient boosting using LightGBM.",
  },
  {
    id: "catboost",
    label: "CatBoost",
    group: "ml",
    detail: "Gradient boosting with support for categorical features.",
  },
  {
    id: "pycaret",
    label: "PyCaret",
    group: "automl",
    requirement: "pycaret>=3.3.2,<4",
    detail:
      "Low-code AutoML. The supported 3.x line requires an older numerical stack; use Python 3.11.",
  },
  {
    id: "flaml",
    label: "FLAML",
    group: "automl",
    requirement: "flaml[automl]",
    detail:
      "Resource-efficient automated model selection and tuning; includes the AutoML extra.",
  },
  {
    id: "tpot",
    label: "TPOT",
    group: "automl",
    detail:
      "Search and optimise machine-learning pipelines using genetic programming. Can require a newer scikit-learn stack than PyCaret 3.x.",
  },
  {
    id: "autogluon-tabular",
    label: "AutoGluon Tabular",
    group: "automl",
    requirement: "autogluon.tabular",
    detail:
      "Automated modelling of tabular data. Basic tabular package; optional model extras are not selected automatically.",
  },
  {
    id: "imbalanced-learn",
    label: "imbalanced-learn",
    group: "ml-tools",
    detail:
      "Resampling and pipelines for imbalanced classification, including SMOTE, over-sampling and under-sampling.",
  },
  {
    id: "optuna",
    label: "Optuna",
    group: "ml-tools",
    detail: "Search for model hyperparameters.",
  },
  {
    id: "shap",
    label: "SHAP",
    group: "ml-tools",
    detail: "Explain predictions and feature contributions.",
  },
  {
    id: "mlflow",
    capabilityId: "mlflow",
    label: "MLflow",
    group: "ml-tools",
    detail:
      "Track experiment parameters, metrics, runs and model artifacts. Includes the full MLflow package; no server is started automatically.",
  },
  {
    id: "matplotlib",
    capabilityId: "plot-matplotlib",
    label: "Matplotlib",
    group: "visualisation",
    detail: "Static charts and scientific figures.",
  },
  {
    id: "seaborn",
    capabilityId: "plot-seaborn",
    label: "Seaborn",
    group: "visualisation",
    detail: "Statistical charts built on Matplotlib.",
  },
  {
    id: "plotly",
    capabilityId: "plot-plotly",
    label: "Plotly",
    group: "visualisation",
    detail: "Interactive charts.",
  },
  {
    id: "build",
    capabilityId: "package-build",
    label: "build",
    group: "packaging",
    dev: true,
    detail: "Build a wheel and source distribution (development dependency).",
  },
  {
    id: "twine",
    capabilityId: "package-publish",
    label: "twine",
    group: "packaging",
    dev: true,
    detail:
      "Check distribution metadata and optionally upload packages (development dependency).",
  },
];
export const libraryById = new Map(libraryCatalog.map((lib) => [lib.id, lib]));
export function libraryModuleIds(ids: readonly string[]): ModuleId[] {
  return [
    ...new Set(
      ids.flatMap(
        (id) =>
          libraryById.get(id)?.capabilityId ??
          libraryById.get(id)?.moduleId ??
          [],
      ),
    ),
  ];
}
