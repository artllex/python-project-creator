"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isEditorOptions = isEditorOptions;
function isEditorOptions(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return false;
    const options = value;
    return (["off", "format", "fix"].includes(String(options.formatOnSave)) &&
        (options.fixOnSave === undefined ||
            typeof options.fixOnSave === "boolean") &&
        ["install", "recommend"].includes(String(options.extensions)) &&
        ["documents", "web", "tasks", "debug", "typeChecking"].every((key) => typeof options[key] === "boolean"));
}
//# sourceMappingURL=editorOptions.js.map