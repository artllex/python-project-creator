"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.visiblePresetIds = exports.presetGroups = exports.templateIds = exports.templateCatalog = void 0;
// One registry for loading, manifest validation and template guides.
exports.templateCatalog = [
    { id: "minimal", label: "Custom" },
    { id: "data-science", label: "Data Analysis" },
    {
        id: "machine-learning",
        label: "Machine Learning",
        guideParents: ["data-science"],
    },
    {
        id: "bayesian-marketing",
        label: "Bayesian Marketing",
        guideParents: ["data-science"],
    },
    { id: "bayesian", label: "Bayesian", guideParents: ["data-science"] },
    { id: "automl", label: "AutoML", guideParents: ["data-science"] },
    {
        id: "econometrics",
        label: "Statistics & Econometrics",
        guideParents: ["data-science"],
    },
    { id: "deep-learning", label: "Deep Learning" },
    { id: "deep-learning-pytorch", label: "Deep Learning - PyTorch" },
    { id: "deep-learning-keras", label: "Deep Learning - Keras / TensorFlow" },
    { id: "generative-ai", label: "Local Generative Models" },
    { id: "llm-application", label: "LLM Applications - API" },
    { id: "package", label: "Package" },
];
exports.templateIds = exports.templateCatalog.map((t) => t.id);
// Visible starting presets are separate from legacy IDs needed for existing projects.
exports.presetGroups = [
    {
        label: "Custom selection",
        presets: [
            {
                id: "minimal",
                description: "Start without preselected libraries; choose freely in the following steps.",
            },
        ],
    },
    {
        label: "Data analysis",
        presets: [
            {
                id: "data-science",
                description: "Explore, prepare and analyse tabular data, with optional reporting and charts.",
            },
            {
                id: "econometrics",
                description: "Statistical analysis, regression and econometric modelling.",
            },
            {
                id: "bayesian-marketing",
                description: "Choose general Bayesian inference or Bayesian Marketing.",
            },
        ],
    },
    {
        label: "Modelling",
        presets: [
            {
                id: "machine-learning",
                description: "Classical ML models with tuning, interpretation and experiment tracking.",
            },
            {
                id: "automl",
                description: "Automated model comparison; PyCaret is the starting engine, alternatives are available next.",
            },
            {
                id: "deep-learning",
                description: "Choose a deep-learning framework, then customise its libraries in Step 3.",
            },
        ],
    },
    {
        label: "Generative AI",
        presets: [
            {
                id: "generative-ai",
                description: "Run or develop generative models locally with Hugging Face tools; no model is downloaded by the creator.",
            },
            {
                id: "llm-application",
                description: "Build applications using hosted LLM APIs; choose providers in capabilities. Local GPU frameworks are not preselected.",
            },
        ],
    },
];
exports.visiblePresetIds = exports.presetGroups.flatMap((group) => group.presets.map((preset) => preset.id));
//# sourceMappingURL=templateCatalog.js.map