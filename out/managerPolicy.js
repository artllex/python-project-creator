"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.installCommand = exports.environmentFolder = exports.managerLabel = exports.managerDefinitions = exports.managers = void 0;
exports.compatibleManagers = compatibleManagers;
exports.addDependencyCommand = addDependencyCommand;
exports.runPrefix = runPrefix;
exports.assertToolVersion = assertToolVersion;
exports.managers = [
    "uv",
    "poetry",
    "pdm",
    "hatch",
    "conda",
];
exports.managerDefinitions = {
    uv: {
        label: "uv",
        environmentFolder: ".venv",
        lockFile: "uv.lock",
        install: "uv sync",
    },
    poetry: {
        label: "Poetry",
        environmentFolder: ".venv",
        lockFile: "poetry.lock",
        install: "poetry install",
    },
    pdm: {
        label: "PDM",
        environmentFolder: ".venv",
        lockFile: "pdm.lock",
        install: "pdm sync -G :all",
    },
    hatch: {
        label: "Hatch",
        environmentFolder: ".venv",
        lockFile: "pylock.toml",
        install: "hatch env lock default\nhatch dep sync\nhatch run python -m pip install --no-deps --editable .",
    },
    conda: {
        label: "Conda",
        environmentFolder: ".conda",
        lockFile: "environment.yml",
        install: "conda env update --prefix .conda --file environment.yml\nconda run --no-capture-output --prefix .conda python -m pip install --no-deps --editable .",
    },
};
const managerLabel = (id) => exports.managerDefinitions[id].label;
exports.managerLabel = managerLabel;
const environmentFolder = (id) => exports.managerDefinitions[id].environmentFolder;
exports.environmentFolder = environmentFolder;
const installCommand = (id) => exports.managerDefinitions[id].install;
exports.installCommand = installCommand;
function compatibleManagers(provider, manager) {
    return (provider === "conda") === (manager === "conda");
}
function addDependencyCommand(manager, requirement, dev = false) {
    if (manager === "uv" || manager === "pdm")
        return `${manager} add ${dev ? "--dev " : ""}${requirement}`;
    if (manager === "poetry")
        return `poetry add ${dev ? "--group dev " : ""}${requirement}`;
    const destination = manager === "conda"
        ? "environment.yml"
        : dev
            ? "dependency-groups.dev in pyproject.toml"
            : "project.dependencies in pyproject.toml";
    return `# Add ${requirement} to ${destination}, then run:\n${(0, exports.installCommand)(manager)}`;
}
function runPrefix(manager) {
    return manager === "conda"
        ? "conda run --no-capture-output --prefix .conda"
        : `${manager} run`;
}
function assertToolVersion(id, versionOutput) {
    if (id !== "hatch")
        return;
    const version = versionOutput.match(/\b(\d+)\.(\d+)\.(\d+)\b/);
    if (!version ||
        Number(version[1]) < 1 ||
        (Number(version[1]) === 1 &&
            (Number(version[2]) < 18 ||
                (Number(version[2]) === 18 && Number(version[3]) < 2))))
        throw new Error("This adapter requires Hatch 1.18.2 or newer for locked environments. Update Hatch or select a compatible executable.");
}
//# sourceMappingURL=managerPolicy.js.map