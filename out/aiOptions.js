"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.officialTorchIndex = void 0;
exports.validTorchRequirement = validTorchRequirement;
exports.validAiOptions = validAiOptions;
exports.aiDependencyIds = aiDependencyIds;
exports.chooseAiOptions = chooseAiOptions;
const wizardNavigation_1 = require("./wizardNavigation");
const wizardNavigation_2 = require("./wizardNavigation");
const tomlDocument_1 = require("./tomlDocument");
const templateSelection_1 = require("./templateSelection");
const officialTorchIndex = (value) => typeof value === "string" &&
    /^https:\/\/download\.pytorch\.org\/whl\/(cpu|cu[0-9]{2,4})$/.test(value);
exports.officialTorchIndex = officialTorchIndex;
function validTorchRequirement(value, index) {
    if (typeof value !== "string")
        return false;
    const match = /^(torch|torchvision|torchaudio) @ (\S+)$/.exec(value);
    if (!match)
        return false;
    try {
        const url = new URL(match[2]);
        const file = decodeURIComponent(url.pathname.split("/").at(-1));
        return ([
            "https://download.pytorch.org",
            "https://download-r2.pytorch.org",
        ].includes(url.origin) &&
            !url.username &&
            !url.password &&
            !url.search &&
            /^\/whl\/(cpu|cu[0-9]{2,4})\//.test(url.pathname) &&
            (!index || url.pathname.startsWith(new URL(index).pathname + "/")) &&
            file.startsWith(match[1] + "-") &&
            /^[A-Za-z0-9._+-]+\.whl$/.test(file) &&
            (!url.hash || /^#sha256=[a-f0-9]{64}$/.test(url.hash)));
    }
    catch {
        return false;
    }
}
function validAiOptions(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return false;
    const ai = value;
    return ((ai.kerasBackend === undefined ||
        ["tensorflow", "torch", "jax"].includes(ai.kerasBackend)) &&
        (ai.torchIndex === undefined || (0, exports.officialTorchIndex)(ai.torchIndex)) &&
        (ai.tensorflowGpu === undefined || typeof ai.tensorflowGpu === "boolean") &&
        (ai.wheelTarget === undefined ||
            /^(win32|linux):cp[0-9]+:[a-z0-9_]+$/.test(ai.wheelTarget)) &&
        (ai.wheelRequirements === undefined ||
            (Array.isArray(ai.wheelRequirements) &&
                ai.wheelRequirements.every((req) => validTorchRequirement(req, ai.torchIndex)))));
}
function aiDependencyIds(ids, backend) {
    const selected = new Set(ids);
    if (selected.has("keras") && backend)
        selected.add(backend);
    if (["torchvision", "torchaudio", "diffusers", "accelerate"].some((id) => selected.has(id)))
        selected.add("torch");
    return [...selected];
}
async function chooseAiOptions(template, previous) {
    let ids = template.selectedLibraryIds ?? [];
    let ai = { ...previous };
    if (ids.includes("keras")) {
        const backend = await (0, wizardNavigation_2.quickPick)([
            { label: "TensorFlow", value: "tensorflow" },
            { label: "PyTorch", value: "torch" },
            { label: "JAX (CPU)", value: "jax" },
        ].sort((a, b) => Number(b.value === previous?.kerasBackend) -
            Number(a.value === previous?.kerasBackend)), {
            title: (0, wizardNavigation_1.stageTitle)(3, "Keras backend"),
            placeHolder: "Keras requires one backend. Existing explicit framework selections are preserved.",
            ignoreFocusOut: true,
        });
        if (!backend)
            return undefined;
        ai.kerasBackend = backend.value;
    }
    else
        delete ai.kerasBackend;
    ids = aiDependencyIds(ids, ai.kerasBackend);
    const customTorch = (template.additionalRequirements ?? []).some((req) => ["torch", "torchvision", "torchaudio"].includes((0, tomlDocument_1.dependencyName)(req) ?? "") && !/^(torch|torchvision|torchaudio)$/.test(req));
    if (ids.includes("torch") && !customTorch) {
        const compute = await (0, wizardNavigation_2.quickPick)([
            { label: "CPU", value: "cpu" },
            { label: "NVIDIA CUDA", value: "cuda" },
        ].sort((a, b) => Number(b.value ===
            (previous?.torchIndex?.includes("/cu") ? "cuda" : "cpu")) -
            Number(a.value ===
                (previous?.torchIndex?.includes("/cu") ? "cuda" : "cpu"))), {
            title: (0, wizardNavigation_1.stageTitle)(3, "PyTorch compute platform"),
            placeHolder: "CPU by default. CUDA requires an existing compatible NVIDIA driver; the creator does not install drivers.",
            ignoreFocusOut: true,
        });
        if (!compute)
            return undefined;
        let index = "https://download.pytorch.org/whl/cpu";
        if (compute.value === "cuda") {
            const value = await (0, wizardNavigation_2.inputBox)({
                title: (0, wizardNavigation_1.stageTitle)(3, "PyTorch official CUDA index"),
                prompt: "Choose the official CUDA wheel index matching your driver (see pytorch.org/get-started/locally). Example: https://download.pytorch.org/whl/cu128",
                value: previous?.torchIndex?.includes("/cu")
                    ? previous.torchIndex
                    : "https://download.pytorch.org/whl/cu128",
                ignoreFocusOut: true,
                validateInput: (value) => (0, exports.officialTorchIndex)(value) && !value.endsWith("/cpu")
                    ? undefined
                    : "Use an official https://download.pytorch.org/whl/cuNNN index.",
            });
            if (value === undefined)
                return undefined;
            index = value;
        }
        if (index !== previous?.torchIndex) {
            delete ai.wheelRequirements;
            delete ai.wheelTarget;
        }
        ai.torchIndex = index;
    }
    else {
        delete ai.torchIndex;
        delete ai.wheelRequirements;
        delete ai.wheelTarget;
    }
    if (ids.includes("tensorflow")) {
        const compute = await (0, wizardNavigation_2.quickPick)([
            { label: "CPU", value: false },
            { label: "NVIDIA CUDA (Linux / WSL only)", value: true },
        ].sort((a, b) => Number(b.value === (previous?.tensorflowGpu ?? false)) -
            Number(a.value === (previous?.tensorflowGpu ?? false))), {
            title: (0, wizardNavigation_1.stageTitle)(3, "TensorFlow compute platform"),
            placeHolder: "Current native Windows TensorFlow is CPU-only. GPU requires Linux/WSL and a compatible driver.",
            ignoreFocusOut: true,
        });
        if (!compute)
            return undefined;
        ai.tensorflowGpu = compute.value;
    }
    else
        delete ai.tensorflowGpu;
    const base = (0, templateSelection_1.selectTemplateLibraries)(template, ids);
    return {
        ...base,
        defaultCapabilityIds: template.defaultCapabilityIds,
        additionalRequirements: template.additionalRequirements,
        ai,
    };
}
//# sourceMappingURL=aiOptions.js.map