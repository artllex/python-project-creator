"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateProjectName = validateProjectName;
exports.toPackageName = toPackageName;
exports.validatePythonVersion = validatePythonVersion;
exports.pythonMinor = pythonMinor;
exports.pythonRequirement = pythonRequirement;
const PROJECT_NAME_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const PYTHON_VERSION_PATTERN = /^3\.(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*))?$/;
function validateProjectName(value) {
    const projectName = value.trim();
    if (!projectName) {
        return "Project name cannot be empty.";
    }
    if (!PROJECT_NAME_PATTERN.test(projectName)) {
        return "Use lowercase kebab-case, for example: customer-segmentation.";
    }
    return undefined;
}
function toPackageName(projectName) {
    return projectName.replaceAll("-", "_");
}
function validatePythonVersion(value) {
    const version = value.trim();
    if (!PYTHON_VERSION_PATTERN.test(version)) {
        return "Use major.minor or major.minor.patch, for example: 3.11 or 3.11.14.";
    }
    const [major] = version.split(".").map(Number);
    if (major !== 3) {
        return "This generator currently supports Python 3 only.";
    }
    return undefined;
}
function pythonMinor(version) {
    const [major, minor] = version.split(".");
    return `${major}.${minor}`;
}
function pythonRequirement(version) {
    const [majorText, minorText] = version.split(".");
    const major = Number(majorText);
    const minor = Number(minorText);
    return `>=${major}.${minor},<${major}.${minor + 1}`;
}
//# sourceMappingURL=naming.js.map