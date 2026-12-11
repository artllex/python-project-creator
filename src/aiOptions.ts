import { stageTitle } from "./wizardNavigation";
import { quickPick, inputBox } from "./wizardNavigation";
import { dependencyName } from "./tomlDocument";
import type { AIOptions, TemplateDefinition } from "./models";
import { selectTemplateLibraries } from "./templateSelection";
export const officialTorchIndex = (value: unknown): value is string =>
  typeof value === "string" &&
  /^https:\/\/download\.pytorch\.org\/whl\/(cpu|cu[0-9]{2,4})$/.test(value);
export function validTorchRequirement(
  value: unknown,
  index?: string,
): value is string {
  if (typeof value !== "string") return false;
  const match = /^(torch|torchvision|torchaudio) @ (\S+)$/.exec(value);
  if (!match) return false;
  try {
    const url = new URL(match[2]);
    const file = decodeURIComponent(url.pathname.split("/").at(-1)!);
    return (
      [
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
      (!url.hash || /^#sha256=[a-f0-9]{64}$/.test(url.hash))
    );
  } catch {
    return false;
  }
}
export function validAiOptions(value: unknown): value is AIOptions {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const ai = value as AIOptions;
  return (
    (ai.kerasBackend === undefined ||
      ["tensorflow", "torch", "jax"].includes(ai.kerasBackend)) &&
    (ai.torchIndex === undefined || officialTorchIndex(ai.torchIndex)) &&
    (ai.tensorflowGpu === undefined || typeof ai.tensorflowGpu === "boolean") &&
    (ai.wheelTarget === undefined ||
      /^(win32|linux):cp[0-9]+:[a-z0-9_]+$/.test(ai.wheelTarget)) &&
    (ai.wheelRequirements === undefined ||
      (Array.isArray(ai.wheelRequirements) &&
        ai.wheelRequirements.every((req) =>
          validTorchRequirement(req, ai.torchIndex),
        )))
  );
}
export function aiDependencyIds(
  ids: readonly string[],
  backend?: AIOptions["kerasBackend"],
): string[] {
  const selected = new Set(ids);
  if (selected.has("keras") && backend) selected.add(backend);
  if (
    ["torchvision", "torchaudio", "diffusers", "accelerate"].some((id) =>
      selected.has(id),
    )
  )
    selected.add("torch");
  return [...selected];
}
export async function chooseAiOptions(
  template: TemplateDefinition,
  previous?: AIOptions,
): Promise<TemplateDefinition | undefined> {
  let ids = template.selectedLibraryIds ?? [];
  let ai: AIOptions = { ...previous };
  if (ids.includes("keras")) {
    const backend = await quickPick(
      [
        { label: "TensorFlow", value: "tensorflow" as const },
        { label: "PyTorch", value: "torch" as const },
        { label: "JAX (CPU)", value: "jax" as const },
      ].sort(
        (a, b) =>
          Number(b.value === previous?.kerasBackend) -
          Number(a.value === previous?.kerasBackend),
      ),
      {
        title: stageTitle(3, "Keras backend"),
        placeHolder:
          "Keras requires one backend. Existing explicit framework selections are preserved.",
        ignoreFocusOut: true,
      },
    );
    if (!backend) return undefined;
    ai.kerasBackend = backend.value;
  } else delete ai.kerasBackend;
  ids = aiDependencyIds(ids, ai.kerasBackend);
  const customTorch = (template.additionalRequirements ?? []).some(
    (req) =>
      ["torch", "torchvision", "torchaudio"].includes(
        dependencyName(req) ?? "",
      ) && !/^(torch|torchvision|torchaudio)$/.test(req),
  );
  if (ids.includes("torch") && !customTorch) {
    const compute = await quickPick(
      [
        { label: "CPU", value: "cpu" },
        { label: "NVIDIA CUDA", value: "cuda" },
      ].sort(
        (a, b) =>
          Number(
            b.value ===
              (previous?.torchIndex?.includes("/cu") ? "cuda" : "cpu"),
          ) -
          Number(
            a.value ===
              (previous?.torchIndex?.includes("/cu") ? "cuda" : "cpu"),
          ),
      ),
      {
        title: stageTitle(3, "PyTorch compute platform"),
        placeHolder:
          "CPU by default. CUDA requires an existing compatible NVIDIA driver; the creator does not install drivers.",
        ignoreFocusOut: true,
      },
    );
    if (!compute) return undefined;
    let index = "https://download.pytorch.org/whl/cpu";
    if (compute.value === "cuda") {
      const value = await inputBox({
        title: stageTitle(3, "PyTorch official CUDA index"),
        prompt:
          "Choose the official CUDA wheel index matching your driver (see pytorch.org/get-started/locally). Example: https://download.pytorch.org/whl/cu128",
        value: previous?.torchIndex?.includes("/cu")
          ? previous.torchIndex
          : "https://download.pytorch.org/whl/cu128",
        ignoreFocusOut: true,
        validateInput: (value) =>
          officialTorchIndex(value) && !value.endsWith("/cpu")
            ? undefined
            : "Use an official https://download.pytorch.org/whl/cuNNN index.",
      });
      if (value === undefined) return undefined;
      index = value;
    }
    if (index !== previous?.torchIndex) {
      delete ai.wheelRequirements;
      delete ai.wheelTarget;
    }
    ai.torchIndex = index;
  } else {
    delete ai.torchIndex;
    delete ai.wheelRequirements;
    delete ai.wheelTarget;
  }
  if (ids.includes("tensorflow")) {
    const compute = await quickPick(
      [
        { label: "CPU", value: false },
        { label: "NVIDIA CUDA (Linux / WSL only)", value: true },
      ].sort(
        (a, b) =>
          Number(b.value === (previous?.tensorflowGpu ?? false)) -
          Number(a.value === (previous?.tensorflowGpu ?? false)),
      ),
      {
        title: stageTitle(3, "TensorFlow compute platform"),
        placeHolder:
          "Current native Windows TensorFlow is CPU-only. GPU requires Linux/WSL and a compatible driver.",
        ignoreFocusOut: true,
      },
    );
    if (!compute) return undefined;
    ai.tensorflowGpu = compute.value;
  } else delete ai.tensorflowGpu;
  const base = selectTemplateLibraries(template, ids);
  return {
    ...base,
    defaultCapabilityIds: template.defaultCapabilityIds,
    additionalRequirements: template.additionalRequirements,
    ai,
  };
}
