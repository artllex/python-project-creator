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
exports.createProjectDocumentation = createProjectDocumentation;
exports.updateProjectDocumentation = updateProjectDocumentation;
const vscode = __importStar(require("vscode"));
const guideContent_1 = require("./guideContent");
const moduleGraph_1 = require("./moduleGraph");
const filePlan_1 = require("./filePlan");
const projectStructure_1 = require("./projectStructure");
const GUIDE_INDEX_LINK = "docs/guides/README.md";
async function createProjectDocumentation(rootUri, options, includeGit, io = filePlan_1.workspaceAccess) {
    const ids = (0, guideContent_1.guideIdsForProject)((0, moduleGraph_1.moduleIds)(options.modules), includeGit, options.projectManager ?? "poetry", options.pythonProvider ?? "uv", options.template.id);
    await writeGuides(rootUri, options, ids, true, io);
    await (0, projectStructure_1.updateProjectStructure)(rootUri, options, io);
}
async function updateProjectDocumentation(rootUri, options, includeGit, io = filePlan_1.workspaceAccess) {
    const ids = (0, guideContent_1.guideIdsForProject)((0, moduleGraph_1.moduleIds)(options.modules), includeGit, options.projectManager ?? "poetry", options.pythonProvider ?? "uv", options.template.id);
    await writeGuides(rootUri, options, ids, false, io);
    await ensureReadmeGuideLink(rootUri, io);
    await (0, projectStructure_1.updateProjectStructure)(rootUri, options, io);
}
async function writeGuides(rootUri, options, ids, overwriteGuides, io) {
    const guidesUri = vscode.Uri.joinPath(rootUri, "docs", "guides");
    await io.createDirectory(guidesUri);
    await Promise.all(ids.map(async (id) => {
        const descriptor = (0, guideContent_1.guideDescriptor)(id);
        const uri = vscode.Uri.joinPath(guidesUri, descriptor.fileName);
        if (!overwriteGuides && (await io.uriExists(uri))) {
            return;
        }
        await io.writeText(uri, (0, guideContent_1.renderGuide)(id, options));
    }));
    const indexUri = vscode.Uri.joinPath(guidesUri, "README.md");
    if (!overwriteGuides && (await io.uriExists(indexUri))) {
        const current = await io.readText(indexUri);
        const missing = ids
            .map(guideContent_1.guideDescriptor)
            .filter((guide) => !current.includes(`](${guide.fileName})`) &&
            !current.includes(`](./${guide.fileName})`))
            .map((guide) => `- [${guide.title}](${guide.fileName})`);
        if (missing.length)
            await io.writeText(indexUri, current + "\n\n" + missing.join("\n") + "\n");
    }
    else {
        await io.writeText(indexUri, (0, guideContent_1.renderGuideIndex)(options.projectName, ids));
    }
}
async function ensureReadmeGuideLink(rootUri, io) {
    const readmeUri = vscode.Uri.joinPath(rootUri, "README.md");
    if (!(await io.uriExists(readmeUri))) {
        await io.writeText(readmeUri, renderGuideLinkSection());
        return;
    }
    const current = await io.readText(readmeUri);
    if (current.includes(GUIDE_INDEX_LINK)) {
        return;
    }
    await io.writeText(readmeUri, `${current.trimEnd()}\n\n\n${renderGuideLinkSection()}`);
}
function renderGuideLinkSection() {
    return `# Documentation\n\n## Project guides\n\nPractical guides: ${GUIDE_INDEX_LINK}\n`;
}
//# sourceMappingURL=projectDocumentation.js.map