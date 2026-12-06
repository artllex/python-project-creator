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
const node_path_1 = require("node:path");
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
    if (!overwriteGuides) {
        for (const [oldPath, newPath] of Object.entries(guideContent_1.guidePaths)) {
            const oldUri = vscode.Uri.joinPath(guidesUri, oldPath), newUri = vscode.Uri.joinPath(guidesUri, newPath);
            if (!(await io.uriExists(oldUri)))
                continue;
            const originalContent = await io.readText(oldUri);
            const content = originalContent.replace(/(\]\()([^\s)]+)(\))/g, (_match, open, href, close) => {
                if (/^(?:[a-z]+:|#|\/)/i.test(href))
                    return open + href + close;
                const [file, anchor] = href.split("#");
                const target = node_path_1.posix.normalize(file);
                return (open +
                    node_path_1.posix.relative(node_path_1.posix.dirname(newPath), guideContent_1.guidePaths[target] ?? target) +
                    (anchor ? "#" + anchor : "") +
                    close);
            });
            if (await io.uriExists(newUri)) {
                if ((await io.readText(newUri)) !== content)
                    throw new Error(`Conflicting guide copies: ${oldPath} and ${newPath}. Both were preserved.`);
            }
            else {
                await io.createDirectory(vscode.Uri.joinPath(guidesUri, newPath.split("/")[0]));
                await io.writeText(newUri, content);
            }
            await io.deleteFile(oldUri);
        }
    }
    await Promise.all(ids.map(async (id) => {
        const descriptor = (0, guideContent_1.guideDescriptor)(id);
        const uri = vscode.Uri.joinPath(guidesUri, descriptor.fileName);
        if (!overwriteGuides && (await io.uriExists(uri))) {
            return;
        }
        await io.createDirectory(vscode.Uri.joinPath(guidesUri, descriptor.fileName.split("/")[0]));
        await io.writeText(uri, (0, guideContent_1.renderGuide)(id, options));
    }));
    const indexUri = vscode.Uri.joinPath(guidesUri, "README.md");
    if (!overwriteGuides && (await io.uriExists(indexUri))) {
        const original = await io.readText(indexUri);
        let current = original;
        for (const [oldPath, newPath] of Object.entries(guideContent_1.guidePaths))
            current = current
                .replaceAll(`](${oldPath})`, `](${newPath})`)
                .replaceAll(`](./${oldPath})`, `](./${newPath})`);
        if (current !== original)
            await io.writeText(indexUri, current);
        const categories = {
            project: "Project",
            environment: "Environment",
            templates: "Templates",
            development: "Development",
            capabilities: "Capabilities",
        };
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
        await io.writeText(indexUri, (0, guideContent_1.renderGuideIndex)(options.projectName, ids));
    }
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
//# sourceMappingURL=projectDocumentation.js.map