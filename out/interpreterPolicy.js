"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isProjectInterpreterPath = isProjectInterpreterPath;
exports.isManualInterpreterSetting = isManualInterpreterSetting;
const node_path_1 = require("node:path");
const normalized = (path) => node_path_1.win32
    .normalize(path)
    .replace(/[\\/]+$/, "")
    .toLowerCase();
function isProjectInterpreterPath(path, executable, root) {
    if (!path)
        return false;
    const resolved = path.replace(/^\$\{workspaceFolder\}/, root);
    const environment = node_path_1.win32.basename(node_path_1.win32.dirname(executable)).toLowerCase() === "scripts"
        ? node_path_1.win32.dirname(node_path_1.win32.dirname(executable))
        : node_path_1.win32.dirname(executable);
    return (normalized(resolved) === normalized(executable) ||
        normalized(resolved) === normalized(environment));
}
function isManualInterpreterSetting(path, executable, root) {
    return Boolean(path && !isProjectInterpreterPath(path, executable, root));
}
//# sourceMappingURL=interpreterPolicy.js.map