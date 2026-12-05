"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderGuideTemplate = renderGuideTemplate;
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const templates = new Map();
// Only generator-owned resources are cached. Target project guides are never overwritten here.
function renderGuideTemplate(id, values = {}) {
    if (!/^[a-z-]+$/.test(id))
        throw new Error("Invalid guide template identifier.");
    let template = templates.get(id);
    if (template === undefined) {
        template = (0, node_fs_1.readFileSync)((0, node_path_1.join)(__dirname, "..", "resources", "guides", `${id}.md`), "utf8");
        templates.set(id, template);
    }
    return template.replace(/\{\{(\w+)\}\}/g, (_match, key) => {
        if (!(key in values))
            throw new Error(`Missing guide value: ${key}`);
        return values[key];
    });
}
//# sourceMappingURL=guideTemplates.js.map