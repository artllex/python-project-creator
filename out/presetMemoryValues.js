"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pickValues = void 0;
exports.safeChoiceValues = safeChoiceValues;
const moduleCatalog_1 = require("./moduleCatalog");
const moduleSections_1 = require("./moduleSections");
const editorTaskCatalog_1 = require("./editorTaskCatalog");
const prefix = "Python Project Creator — ";
const devIds = [...moduleSections_1.extraDevelopmentIds, "ruff", "pytest", "mypy", "pre-commit"];
exports.pickValues = {
    "development-tools": devIds,
    "on-save": ["format", "fix"],
    "local-configuration": [
        "manager:uv",
        "manager:poetry",
        "manager:pdm",
        "manager:hatch",
        "manager:conda",
        ...moduleSections_1.infrastructureIds,
    ],
    [prefix + "Step 5: Execution source"]: [
        "existing",
        "uv",
        "poetry",
        "pdm",
        "hatch",
        "conda",
        "databricks",
        "spark-connect",
    ],
    [prefix + "Step 6: Execution source"]: [
        "existing",
        "uv",
        "poetry",
        "pdm",
        "hatch",
        "conda",
        "databricks",
        "spark-connect",
    ],
    [prefix + "Step 4: Project capabilities"]: moduleCatalog_1.moduleIds.filter(moduleSections_1.isFunctionalCapability),
    [prefix + "Step 5: Development tooling"]: [
        "quick",
        "standard",
        "strict",
        "custom",
    ],
    [prefix + "Step 5: Development tooling — Tools"]: devIds,
    [prefix + "Step 6: Work environment"]: ["local", "databricks"],
    [prefix + "Step 6.1: Local execution infrastructure"]: moduleSections_1.infrastructureIds,
    [prefix + "Step 7: Python manager"]: [
        "existing",
        "uv",
        "poetry",
        "pdm",
        "hatch",
        "conda",
    ],
    [prefix + "Step 9: Project manager"]: [
        "uv",
        "poetry",
        "pdm",
        "hatch",
        "conda",
    ],
    [prefix + "Step 11: Databricks: How will you work?"]: [
        "examples",
        "configuration",
    ],
};
const setupIds = [
    "git",
    "svn-preview",
    "project-manager-preview",
    "packages",
    "open",
    "extensions",
    "format",
    "fix",
    "debug",
    "template-example",
    ...editorTaskCatalog_1.editorTaskCatalog.map((task) => `task:${task.id}`),
];
function safeChoiceValues(raw) {
    const result = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return result;
    const migrated = { ...raw };
    const migrations = {
        "Step 5: Development tooling": [
            "Step 9: Development tooling",
            "Step 8: Development tooling",
        ],
        "Step 5: Development tooling — Tools": [
            "Step 5: Development tooling — Custom",
            "Step 9: Development tooling — Custom",
            "Step 8: Development tooling — Custom",
        ],
        "Step 6: Work environment": ["Step 5: Work environment"],
        "Step 7: Python manager": [
            "Step 6: Python manager",
            "Step 5: Python manager",
        ],
        "Step 9: Project manager": [
            "Step 8: Project manager",
            "Step 7: Project manager",
        ],
        "Step 11: Databricks: How will you work?": [
            "Step 10: Databricks: How will you work?",
        ],
    };
    for (const [target, sources] of Object.entries(migrations))
        if (migrated[prefix + target] === undefined) {
            const source = sources.find((key) => migrated[prefix + key] !== undefined);
            if (source)
                migrated[prefix + target] = migrated[prefix + source];
        }
    if (migrated[prefix + "Step 5: Development tooling — Tools"] === undefined) {
        const profile = migrated[prefix + "Step 5: Development tooling"];
        if (Array.isArray(profile))
            migrated[prefix + "Step 5: Development tooling — Tools"] =
                profile.includes("quick")
                    ? ["ruff"]
                    : profile.includes("strict")
                        ? ["ruff", "pytest", "pre-commit", "mypy"]
                        : profile.includes("standard")
                            ? ["ruff", "pytest", "pre-commit"]
                            : [];
    }
    if (migrated[prefix + "Step 6: Execution source"] === undefined) {
        const remote = migrated[prefix + "Step 6: Work environment"], provider = migrated[prefix + "Step 7: Python manager"];
        if (Array.isArray(remote) && remote.includes("databricks"))
            migrated[prefix + "Step 6: Execution source"] = ["databricks"];
        else if (Array.isArray(provider))
            migrated[prefix + "Step 6: Execution source"] = provider;
    }
    if (migrated["on-save"] === undefined && Array.isArray(migrated.setup))
        migrated["on-save"] = migrated.setup.filter((id) => ["format", "fix"].includes(String(id)));
    const oldInfrastructure = migrated[prefix + "Step 6.1: Local execution infrastructure"] ??
        migrated["local-configuration"];
    if (Array.isArray(oldInfrastructure) && oldInfrastructure.includes("jupyter"))
        migrated[prefix + "Step 4: Project capabilities"] = [
            ...new Set([
                ...(Array.isArray(migrated[prefix + "Step 4: Project capabilities"])
                    ? migrated[prefix + "Step 4: Project capabilities"]
                    : []),
                "jupyter",
            ]),
        ];
    const validation = migrated[prefix + "Step 4: Project capabilities"];
    if (Array.isArray(validation)) {
        const moved = validation.filter((id) => ["pydantic", "pydantic-settings"].includes(id));
        if (moved.length) {
            const prior = migrated["development-tools"] ??
                migrated[prefix + "Step 5: Development tooling — Tools"] ?? [
                "ruff",
                "pytest",
                "pre-commit",
            ];
            migrated["development-tools"] = [
                ...new Set([...(Array.isArray(prior) ? prior : []), ...moved]),
            ];
        }
    }
    const oldCapabilities = migrated[prefix + "Step 4: Project capabilities"];
    if (Array.isArray(oldCapabilities)) {
        if (migrated[prefix + "Step 6: Work environment"] === undefined &&
            oldCapabilities.includes("databricks"))
            migrated[prefix + "Step 6: Work environment"] = ["databricks"];
        if (migrated[prefix + "Step 6.1: Local execution infrastructure"] ===
            undefined &&
            oldCapabilities.some((id) => moduleSections_1.infrastructureIds.includes(id)))
            migrated[prefix + "Step 6.1: Local execution infrastructure"] =
                oldCapabilities.filter((id) => moduleSections_1.infrastructureIds.includes(id));
        const extras = oldCapabilities.filter((id) => moduleSections_1.extraDevelopmentIds.includes(id));
        if (extras.length) {
            const profile = migrated[prefix + "Step 5: Development tooling"];
            const previous = migrated[prefix + "Step 5: Development tooling — Tools"];
            const defaults = Array.isArray(profile) && profile.includes("quick")
                ? ["ruff"]
                : Array.isArray(profile) && profile.includes("strict")
                    ? ["ruff", "pytest", "pre-commit", "mypy"]
                    : ["ruff", "pytest", "pre-commit"];
            migrated[prefix + "Step 5: Development tooling — Tools"] = [
                ...(Array.isArray(profile) &&
                    profile.includes("custom") &&
                    Array.isArray(previous)
                    ? previous
                    : defaults),
                ...extras,
            ];
            migrated[prefix + "Step 5: Development tooling"] = ["custom"];
        }
    }
    if (migrated[prefix + "Step 5: Execution source"] === undefined &&
        migrated[prefix + "Step 6: Execution source"] !== undefined)
        migrated[prefix + "Step 5: Execution source"] =
            migrated[prefix + "Step 6: Execution source"];
    for (const [key, value] of Object.entries(migrated)) {
        if (key === "python-version" &&
            typeof value === "string" &&
            /^3\.\d{1,2}(?:\.\d{1,3})?$/.test(value))
            result[key] = value;
        const allowed = key === "setup" ? setupIds : exports.pickValues[key];
        if (allowed && Array.isArray(value))
            result[key] = [
                ...new Set(value.filter((id) => typeof id === "string" && allowed.includes(id))),
            ];
    }
    return result;
}
//# sourceMappingURL=presetMemoryValues.js.map