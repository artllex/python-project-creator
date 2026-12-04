"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.markerPayload = markerPayload;
exports.markerLine = markerLine;
exports.lastNonEmptyLine = lastNonEmptyLine;
exports.lastNonEmptyLineOrUndefined = lastNonEmptyLineOrUndefined;
function markerPayload(stdout, marker) {
    return markerLine(stdout, marker).slice(marker.length);
}
function markerLine(stdout, marker) {
    const lines = stdout
        .split(/\r?\n/)
        .map((value) => value.trim());
    for (let index = lines.length - 1; index >= 0; index -= 1) {
        if (lines[index].startsWith(marker)) {
            return lines[index];
        }
    }
    throw new Error(`Expected process marker '${marker}' was not returned.`);
}
function lastNonEmptyLine(stdout) {
    const line = lastNonEmptyLineOrUndefined(stdout);
    if (!line) {
        throw new Error("The command did not return a path.");
    }
    return line;
}
function lastNonEmptyLineOrUndefined(stdout) {
    return stdout
        .split(/\r?\n/)
        .map((value) => value.trim())
        .filter(Boolean)
        .at(-1);
}
//# sourceMappingURL=processOutput.js.map