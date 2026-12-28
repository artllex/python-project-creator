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
const guideOwnership_1 = require("./guideOwnership");
const guideMigration_1 = require("./guideMigration");
const guideCatalog_1 = require("./guideCatalog");
const vscode = __importStar(require("vscode"));
const guideContent_1 = require("./guideContent");
const moduleGraph_1 = require("./moduleGraph");
const filePlan_1 = require("./filePlan");
const projectStructure_1 = require("./projectStructure");
const GUIDE_INDEX_LINK = "docs/guides/README.md";
async function createProjectDocumentation(rootUri, options, includeGit, io = filePlan_1.workspaceAccess) {
    const ids = (0, guideContent_1.guideIdsForProject)((0, moduleGraph_1.moduleIds)(options.modules), includeGit, options.projectManager ?? "poetry", options.pythonProvider ?? "uv", options.template.id);
    await writeGuides(rootUri, options, environmentGuides(options, ids), true, io);
    await (0, projectStructure_1.updateProjectStructure)(rootUri, options, io);
}
async function updateProjectDocumentation(rootUri, options, includeGit, io = filePlan_1.workspaceAccess) {
    const ids = (0, guideContent_1.guideIdsForProject)((0, moduleGraph_1.moduleIds)(options.modules), includeGit, options.projectManager ?? "poetry", options.pythonProvider ?? "uv", options.template.id);
    const result = await writeGuides(rootUri, options, environmentGuides(options, ids), false, io);
    await ensureReadmeGuideLink(rootUri, io);
    await (0, projectStructure_1.updateProjectStructure)(rootUri, options, io);
    return result;
}
async function writeGuides(rootUri, options, ids, overwriteGuides, io) {
    const guidesUri = vscode.Uri.joinPath(rootUri, "docs", "guides");
    await io.createDirectory(guidesUri);
    const ownership = await guideOwnership_1.GuideOwnership.load(rootUri, io);
    if (!overwriteGuides)
        await (0, guideMigration_1.migrateLegacyGuides)(guidesUri, io);
    await Promise.all(ids.map(async (id) => {
        const descriptor = (0, guideContent_1.guideDescriptor)(id);
        const uri = vscode.Uri.joinPath(guidesUri, descriptor.fileName);
        const content = (0, guideContent_1.renderGuide)(id, options);
        if (!overwriteGuides &&
            (await io.uriExists(uri)) &&
            !ownership.canReplace(descriptor.fileName, await io.readText(uri), content, id, (0, guideContent_1.guideValues)(options)))
            return;
        await io.createDirectory(vscode.Uri.joinPath(guidesUri, descriptor.fileName.split("/")[0]));
        await io.writeText(uri, content);
        ownership.record(descriptor.fileName, content);
    }));
    const indexUri = vscode.Uri.joinPath(guidesUri, "README.md");
    if (!overwriteGuides && (await io.uriExists(indexUri))) {
        const original = await io.readText(indexUri);
        const next = (0, guideContent_1.renderGuideIndex)(options.projectName, ids);
        if (ownership.canReplace("README.md", original, next)) {
            await io.writeText(indexUri, next);
            ownership.record("README.md", next);
            await ownership.save();
            return { preserved: [...ownership.preserved] };
        }
        let current = original;
        for (const [oldPath, newPath] of Object.entries(guideContent_1.guidePaths))
            current = current
                .replaceAll(`](${oldPath})`, `](${newPath})`)
                .replaceAll(`](./${oldPath})`, `](./${newPath})`);
        if (current !== original)
            await io.writeText(indexUri, current);
        const categories = guideCatalog_1.guideCategories;
        if (!/^## /m.test(current)) {
            const groups = new Map();
            const rest = current
                .split(/\r?\n/)
                .filter((line) => {
                const match = /^- \[[^\]]+\]\(\.?\/?([^\s)]+)\)/.exec(line);
                const folder = match?.[1].split("/")[0];
                if (!folder || !categories[folder])
                    return true;
                groups.set(folder, [...(groups.get(folder) ?? []), line]);
                return false;
            })
                .join("\n")
                .trimEnd();
            current =
                rest +
                    "\n\n" +
                    Object.entries(categories)
                        .filter(([folder]) => groups.has(folder))
                        .map(([folder, title]) => `## ${title}\n\n${groups.get(folder).join("\n")}`)
                        .join("\n\n") +
                    "\n";
        }
        for (const guide of ids.map(guideContent_1.guideDescriptor)) {
            if (current.includes(`](${guide.fileName})`) ||
                current.includes(`](./${guide.fileName})`))
                continue;
            const title = categories[guide.fileName.split("/")[0]];
            const heading = `## ${title}`;
            const link = `- [${guide.title}](./${guide.fileName}) � ${guide.summary}\n`;
            const at = current.indexOf(heading + "\n");
            if (at < 0)
                current = current.trimEnd() + `\n\n${heading}\n\n${link}`;
            else {
                const next = current.indexOf("\n## ", at + heading.length);
                const insert = next < 0 ? current.length : next;
                current =
                    current.slice(0, insert).trimEnd() +
                        "\n" +
                        link +
                        "\n" +
                        current.slice(insert);
            }
        }
        if (current !== original)
            await io.writeText(indexUri, current);
    }
    else {
        const content = (0, guideContent_1.renderGuideIndex)(options.projectName, ids);
        await io.writeText(indexUri, content);
        ownership.record("README.md", content);
    }
    await ownership.save();
    return { preserved: [...ownership.preserved] };
}
async function ensureReadmeGuideLink(rootUri, io) {
    const readmeUri = vscode.Uri.joinPath(rootUri, "README.md");
    if (!(await io.uriExists(readmeUri))) {
        await io.writeText(readmeUri, renderGuideLinkSection());
        return;
    }
    const originalReadme = await io.readText(readmeUri);
    let current = originalReadme;
    for (const [oldPath, newPath] of Object.entries(guideContent_1.guidePaths))
        current = current
            .replaceAll(`](docs/guides/${oldPath})`, `](docs/guides/${newPath})`)
            .replaceAll(`](./docs/guides/${oldPath})`, `](./docs/guides/${newPath})`);
    if (current !== originalReadme)
        await io.writeText(readmeUri, current);
    if (current.includes(GUIDE_INDEX_LINK)) {
        return;
    }
    await io.writeText(readmeUri, `${current.trimEnd()}\n\n\n${renderGuideLinkSection()}`);
}
function renderGuideLinkSection() {
    return `# Documentation\n\n## Project guides\n\nPractical guides: ${GUIDE_INDEX_LINK}\n`;
}
function environmentGuides(options, ids) {
    return options.localEnvironment === false
        ? ids.filter((id) => ![
            "uv-project",
            "uv-python",
            "python",
            "poetry",
            "pdm",
            "hatch",
            "conda",
        ].includes(id))
        : ids;
}
//# sourceMappingURL=projectDocumentation.js.map