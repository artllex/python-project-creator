"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.presetFamilyLabel = exports.presetFamilyId = exports.presetVariants = exports.mlModelIds = void 0;
exports.validPresetVariant = validPresetVariant;
exports.applyPresetVariant = applyPresetVariant;
exports.existingPresetVariantId = existingPresetVariantId;
exports.decodeMlModels = decodeMlModels;
exports.encodeMlModels = encodeMlModels;
exports.validFamilyVariant = validFamilyVariant;
const tomlDocument_1 = require("./tomlDocument");
const libraryCatalog_1 = require("./libraryCatalog");
exports.mlModelIds = ["scikit-learn", "xgboost", "lightgbm", "catboost"];
const engines = ["pycaret", "h2o", "flaml", "tpot", "autogluon-tabular"];
exports.presetVariants = {
    "data-science": [
        {
            id: "pandas",
            label: "pandas",
            description: "pandas as the direct table-processing foundation.",
            omit: ["polars"],
        },
        {
            id: "polars",
            label: "Polars",
            description: "Polars as the direct table-processing foundation; dependencies may still bring pandas indirectly.",
            omit: ["pandas"],
            include: ["polars"],
        },
    ],
    econometrics: [
        {
            id: "statistics",
            label: "Statistics - SciPy",
            description: "Numerical statistics with NumPy, pandas and SciPy.",
            omit: ["statsmodels"],
        },
        {
            id: "econometrics",
            label: "Econometrics - statsmodels",
            description: "Regression, econometrics and time-series analysis with statsmodels.",
        },
    ],
    "bayesian-marketing": [
        {
            id: "bayesian",
            label: "Bayesian - PyMC + ArviZ",
            description: "General probabilistic modelling and Bayesian inference without PyMC-Marketing.",
            templateId: "bayesian",
        },
        {
            id: "marketing",
            label: "Bayesian Marketing",
            description: "Marketing models with PyMC-Marketing, PyMC and ArviZ.",
        },
    ],
    "machine-learning": [
        {
            id: "all",
            label: "Full model set",
            description: "All registered classical models plus the existing ML tools.",
        },
        ...exports.mlModelIds.map((id) => ({
            id,
            label: id,
            description: `${id} models with the preset's existing ML tools.`,
            omit: exports.mlModelIds,
            include: [id],
        })),
    ],
    automl: engines.map((id) => ({
        id,
        label: {
            pycaret: "PyCaret",
            h2o: "H2O",
            flaml: "FLAML",
            tpot: "TPOT",
            "autogluon-tabular": "AutoGluon Tabular",
        }[id],
        description: id === "h2o"
            ? "H2O AutoML client; Java is required for a local H2O cluster."
            : `${id} as the starting AutoML engine; other engines remain available in Step 3.`,
        omit: engines,
        include: [id],
    })),
    "deep-learning": [
        {
            id: "pytorch",
            label: "PyTorch",
            description: "PyTorch and TorchVision with NumPy and TensorBoard.",
            include: ["torch", "torchvision"],
        },
        {
            id: "tensorflow",
            label: "TensorFlow",
            description: "TensorFlow with NumPy and TensorBoard.",
            include: ["tensorflow"],
        },
        {
            id: "keras",
            label: "Keras",
            description: "Keras with a backend selected after Step 3.",
            include: ["keras"],
        },
        {
            id: "jax",
            label: "JAX",
            description: "JAX CPU with NumPy and TensorBoard.",
            include: ["jax"],
        },
    ],
    "generative-ai": [
        {
            id: "all",
            label: "Full set - text and diffusion",
            description: "The existing Transformers and Diffusers toolset; no model downloads.",
        },
        {
            id: "text",
            label: "Language models - Transformers",
            description: "Transformers, without the direct Diffusers requirement.",
            omit: ["diffusers"],
        },
        {
            id: "diffusion",
            label: "Diffusion - Diffusers",
            description: "Diffusers with Transformers for text encoders; no direct Datasets requirement.",
            omit: ["datasets"],
        },
    ],
    "llm-application": [
        {
            id: "langchain",
            label: "LangChain",
            description: "LangChain applications; select provider APIs in capabilities.",
            framework: "ai-langchain",
        },
        {
            id: "langgraph",
            label: "LangGraph",
            description: "Stateful LLM workflows; select provider APIs in capabilities.",
            framework: "ai-langgraph",
        },
        {
            id: "llamaindex",
            label: "LlamaIndex",
            description: "Document and retrieval applications; select provider APIs in capabilities.",
            framework: "ai-llamaindex",
        },
    ],
};
const presetFamilyId = (id) => id === "bayesian" ? "bayesian-marketing" : id;
exports.presetFamilyId = presetFamilyId;
const presetFamilyLabel = (id, label) => id === "bayesian-marketing" ? "Bayesian" : label;
exports.presetFamilyLabel = presetFamilyLabel;
function validPresetVariant(templateId, value) {
    if (templateId === "machine-learning" &&
        typeof value === "string" &&
        value.startsWith("models:"))
        return decodeMlModels(value) !== undefined;
    const variants = exports.presetVariants[(0, exports.presetFamilyId)(templateId)];
    return (typeof value === "string" &&
        Array.isArray(variants) &&
        variants.some((v) => v.id === value &&
            (v.templateId ?? (0, exports.presetFamilyId)(templateId)) === templateId));
}
function applyPresetVariant(templates, family, variantId) {
    const variants = exports.presetVariants[family];
    const selectedModels = family === "machine-learning" && variantId?.startsWith("models:")
        ? decodeMlModels(variantId)
        : undefined;
    const variant = selectedModels
        ? {
            id: variantId,
            label: "Selected models",
            description: "Selected classical models with the existing ML tools.",
            omit: exports.mlModelIds,
            include: selectedModels,
        }
        : (variants?.find((v) => v.id === variantId) ?? variants?.[0]);
    const base = templates.find((t) => t.id === (variant?.templateId ?? family));
    if (!base)
        throw new Error(`Unknown preset ${family}.`);
    if (!variant)
        return base;
    const omitted = new Set(variant.omit ?? []);
    const dependencies = base.runtimeDependencies.filter((req) => !omitted.has((0, tomlDocument_1.dependencyName)(req) ?? ""));
    for (const id of variant.include ?? []) {
        const lib = libraryCatalog_1.libraryById.get(id);
        if (!lib)
            throw new Error(`Unknown variant library ${id}.`);
        if (!dependencies.some((req) => (0, tomlDocument_1.dependencyName)(req) === id))
            dependencies.push(lib.requirement ?? id);
    }
    const frameworks = [
        "ai-langchain",
        "ai-langgraph",
        "ai-llamaindex",
    ];
    if (variant.framework) {
        const frameworkPackages = {
            "ai-langchain": "langchain",
            "ai-langgraph": "langgraph",
            "ai-llamaindex": "llama-index-core",
        };
        for (let index = dependencies.length - 1; index >= 0; index--)
            if (Object.values(frameworkPackages).includes((0, tomlDocument_1.dependencyName)(dependencies[index]) ?? ""))
                dependencies.splice(index, 1);
        dependencies.push(frameworkPackages[variant.framework]);
    }
    return {
        ...base,
        description: `${base.label}: ${variant.description}`,
        presetVariantId: variant.id,
        runtimeDependencies: dependencies,
        defaultModules: variant.framework
            ? [
                ...base.defaultModules.filter((id) => !frameworks.includes(id)),
                variant.framework,
            ]
            : base.defaultModules,
    };
}
function existingPresetVariantId(id, explicit) {
    return (explicit ??
        {
            "data-science": "pandas",
            econometrics: "econometrics",
            "bayesian-marketing": "marketing",
            bayesian: "bayesian",
            "machine-learning": "all",
            automl: "pycaret",
            "generative-ai": "all",
            "llm-application": "langchain",
        }[id]);
}
function decodeMlModels(value) {
    if (value === undefined || value === "all")
        return [...exports.mlModelIds];
    if (exports.mlModelIds.includes(value))
        return [value];
    if (!value.startsWith("models:"))
        return undefined;
    const ids = value.slice(7) ? value.slice(7).split(",") : [];
    if (new Set(ids).size !== ids.length ||
        ids.some((id) => !exports.mlModelIds.includes(id)))
        return undefined;
    return exports.mlModelIds.filter((id) => ids.includes(id));
}
function encodeMlModels(ids) {
    const selected = exports.mlModelIds.filter((id) => ids.includes(id));
    return selected.length === exports.mlModelIds.length
        ? "all"
        : "models:" + selected.join(",");
}
function validFamilyVariant(family, value) {
    if (typeof value !== "string")
        return false;
    const variants = exports.presetVariants[family];
    return (Array.isArray(variants) &&
        (variants.some((v) => v.id === value) ||
            (family === "machine-learning" && decodeMlModels(value) !== undefined)));
}
//# sourceMappingURL=presetVariants.js.map