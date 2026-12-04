"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pythonRequestKind = pythonRequestKind;
exports.pythonInstallArguments = pythonInstallArguments;
exports.pythonResolutionMessage = pythonResolutionMessage;
exports.versionMatchesRequest = versionMatchesRequest;
function pythonRequestKind(requestedVersion) {
    return requestedVersion.split(".").length === 2 ? "minor" : "exact";
}
function pythonInstallArguments(requestedVersion) {
    const arguments_ = ["python", "install"];
    if (pythonRequestKind(requestedVersion) === "minor") {
        arguments_.push("--upgrade");
    }
    arguments_.push(requestedVersion);
    return arguments_;
}
function pythonResolutionMessage(requestedVersion) {
    if (pythonRequestKind(requestedVersion) === "minor") {
        return (`Python ${requestedVersion} requested without a patch; ` +
            `uv will upgrade to the latest available ${requestedVersion}.x patch.`);
    }
    return `Exact Python version requested: ${requestedVersion}.`;
}
function versionMatchesRequest(actual, requested) {
    const requestedParts = requested.split(".");
    const actualParts = actual.split(".");
    return requestedParts.every((part, index) => actualParts[index] === part);
}
//# sourceMappingURL=pythonRequest.js.map