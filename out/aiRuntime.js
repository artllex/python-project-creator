"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.selectTorchWheel = selectTorchWheel;
exports.prepareAiRuntime = prepareAiRuntime;
exports.readOfficialIndex = readOfficialIndex;
const https = __importStar(require("node:https"));
const tls = __importStar(require("node:tls"));
const tooling_1 = require("./tooling");
const tomlDocument_1 = require("./tomlDocument");
const aiOptions_1 = require("./aiOptions");
function selectTorchWheel(html, index, name, pythonTag, platform, machine) {
    const candidates = [...html.matchAll(/href=["']([^"']+)["']/g)].flatMap((match) => {
        const url = new URL(match[1].replace(/&amp;/g, "&"), index + "/");
        if (!(0, aiOptions_1.validTorchRequirement)(`${name} @ ${url.href}`, index.replace(/\/(torch|torchvision|torchaudio)$/, "")))
            return [];
        const file = decodeURIComponent(url.pathname.split("/").at(-1));
        if (!file.startsWith(name + "-") ||
            !file.includes(`-${pythonTag}-${pythonTag}-`) ||
            !file.endsWith(".whl"))
            return [];
        const windows = platform === "win32" &&
            ["amd64", "x86_64"].includes(machine) &&
            file.endsWith("win_amd64.whl");
        const linux = platform === "linux" &&
            file.includes("linux") &&
            file.endsWith(`${["amd64", "x86_64"].includes(machine) ? "x86_64" : "aarch64"}.whl`);
        const version = new RegExp(`^${name}-([0-9]+)\\.([0-9]+)\\.([0-9]+)(?:\\+[^-]+)?-`).exec(file);
        return (windows || linux) && version
            ? [{ url: url.href, version: version.slice(1, 4).map(Number) }]
            : [];
    });
    candidates.sort((a, b) => {
        for (let i = 0; i < 3; i++) {
            const diff = b.version[i] - a.version[i];
            if (diff)
                return diff;
        }
        return 0;
    });
    if (!candidates.length)
        throw new Error(`No stable ${name} wheel for ${pythonTag}/${platform}/${machine} at ${index}. Choose a supported Python/platform or CPU/CUDA distribution.`);
    return `${name} @ ${candidates[0].url}`;
}
async function prepareAiRuntime(options, target, runtime, output, token) {
    const ai = options.template.ai;
    const names = new Set(options.template.runtimeDependencies.map(tomlDocument_1.dependencyName));
    if (ai?.tensorflowGpu && target.kind === "windows")
        throw new Error("Current TensorFlow CUDA requires Linux/WSL. Select CPU for native Windows.");
    if (names.has("h2o") && options.actions.installPackages) {
        try {
            await (0, tooling_1.runTarget)(target, "java", ["-version"], output, token);
        }
        catch {
            throw new Error("H2O requires Java. Install a supported Java runtime or create files without installing packages. No H2O process was started.");
        }
    }
    if (!ai?.torchIndex || !names.has("torch"))
        return;
    const customTorch = (options.template.additionalRequirements ?? []).filter((req) => ["torch", "torchvision", "torchaudio"].includes((0, tomlDocument_1.dependencyName)(req) ?? "") && !/^(torch|torchvision|torchaudio)$/.test(req));
    if (customTorch.length)
        throw new Error("Custom PyTorch version bounds cannot be combined with automatic CPU/CUDA wheel selection. Use the catalogue distribution choice, or manage pinned PyTorch requirements manually in pyproject.toml.");
    if (!(0, aiOptions_1.officialTorchIndex)(ai.torchIndex))
        throw new Error("Invalid PyTorch index.");
    const identity = JSON.parse((await (0, tooling_1.runTarget)(target, runtime.executable, [
        "-c",
        "import sys,platform,json;print(json.dumps(['cp'+str(sys.version_info[0])+str(sys.version_info[1]),sys.platform,platform.machine().lower()]))",
    ], output, token)).stdout.trim());
    const [pythonTag, platform, machine] = identity;
    if (!["amd64", "x86_64", "aarch64", "arm64"].includes(machine))
        throw new Error("PyTorch wheel selection currently supports x64/ARM64 only.");
    const signature = `${platform}:${pythonTag}:${machine}`;
    const packages = ["torch", "torchvision", "torchaudio"].filter((name) => names.has(name));
    let requirements = ai.wheelTarget === signature &&
        ai.wheelRequirements?.every((req) => (0, aiOptions_1.validTorchRequirement)(req, ai.torchIndex))
        ? ai.wheelRequirements
        : undefined;
    if (!requirements ||
        !packages.every((name) => requirements.some((req) => req.startsWith(name + " @ ")))) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 30000);
        const subscription = token.onCancellationRequested(() => controller.abort());
        try {
            requirements = await Promise.all(packages.map(async (name) => {
                const html = await readOfficialIndex(`${ai.torchIndex}/${name}/`, controller.signal);
                return selectTorchWheel(html, `${ai.torchIndex}/${name}`, name, pythonTag, platform, machine);
            }));
        }
        finally {
            controller.abort();
            clearTimeout(timeout);
            subscription.dispose();
        }
    }
    const byName = new Map(requirements.map((req) => [(0, tomlDocument_1.dependencyName)(req), req]));
    options.template = {
        ...options.template,
        runtimeDependencies: options.template.runtimeDependencies.map((req) => byName.get((0, tomlDocument_1.dependencyName)(req)) ?? req),
        ai: { ...ai, wheelTarget: signature, wheelRequirements: requirements },
    };
}
// Trust the OS certificate store where supported (including enterprise roots),
// without changing the extension host's TLS defaults or disabling verification.
function readOfficialIndex(url, signal) {
    if (!/^https:\/\/download\.pytorch\.org\/whl\/(cpu|cu[0-9]{2,4})\/(torch|torchvision|torchaudio)\/$/.test(url))
        return Promise.reject(new Error("Invalid official index URL."));
    const certs = tls;
    const ca = certs.getCACertificates
        ? [
            ...certs.getCACertificates("default"),
            ...certs.getCACertificates("system"),
        ]
        : undefined;
    return new Promise((resolve, reject) => {
        const request = https.get(url, { signal, ...(ca ? { ca } : {}) }, (response) => {
            if (response.statusCode !== 200) {
                response.resume();
                reject(new Error(`PyTorch index returned ${response.statusCode}.`));
                return;
            }
            let text = "", size = 0;
            response.setEncoding("utf8");
            response.on("data", (chunk) => {
                size += Buffer.byteLength(chunk);
                if (size > 8_000_000) {
                    response.destroy(new Error("PyTorch index is too large."));
                    return;
                }
                text += chunk;
            });
            response.on("end", () => resolve(text));
            response.on("error", reject);
        });
        request.on("error", reject);
    });
}
//# sourceMappingURL=aiRuntime.js.map