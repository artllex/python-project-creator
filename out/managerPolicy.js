"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.managerLabel = exports.managers = void 0;
exports.runPrefix = runPrefix;
exports.assertToolVersion = assertToolVersion;
exports.managers = [
    "uv",
    "poetry",
    "pdm",
    "hatch",
    "conda",
];
const managerLabel = (id) => ({ uv: "uv", poetry: "Poetry", pdm: "PDM", hatch: "Hatch", conda: "Conda" })[id];
exports.managerLabel = managerLabel;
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