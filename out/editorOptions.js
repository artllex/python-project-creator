"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isEditorOptions = isEditorOptions;
const editorTaskCatalog_1 = require("./editorTaskCatalog");
function isEditorOptions(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return false;
    const options = value;
    return ((options.taskIds === undefined ||
        (Array.isArray(options.taskIds) &&
            options.taskIds.every((id) => typeof id === "string" && editorTaskCatalog_1.editorTaskIds.includes(id)) &&
            new Set(options.taskIds).size === options.taskIds.length)) &&
        ["off", "format", "fix"].includes(String(options.formatOnSave)) &&
        (options.fixOnSave === undefined ||
            typeof options.fixOnSave === "boolean") &&
        ["install", "recommend"].includes(String(options.extensions)) &&
        ["documents", "web", "tasks", "debug", "typeChecking"].every((key) => typeof options[key] === "boolean"));
}
//# sourceMappingURL=editorOptions.js.map