"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.guideDescriptor = exports.guidePaths = void 0;
exports.guideIdsForProject = guideIdsForProject;
exports.renderGuideIndex = renderGuideIndex;
exports.renderGuide = renderGuide;
exports.guideValues = guideValues;
const tomlDocument_1 = require("./tomlDocument");
const libraryCatalog_1 = require("./libraryCatalog");
const templateCatalog_1 = require("./templateCatalog");
const editorTaskCatalog_1 = require("./editorTaskCatalog");
const guideTemplates_1 = require("./guideTemplates");
const managerPolicy_1 = require("./managerPolicy");
const managerGuideContent_1 = require("./managerGuideContent");
const moduleCatalog_1 = require("./moduleCatalog");
const guideCatalog_1 = require("./guideCatalog");
var guideCatalog_2 = require("./guideCatalog");
Object.defineProperty(exports, "guidePaths", { enumerable: true, get: function () { return guideCatalog_2.guidePaths; } });
Object.defineProperty(exports, "guideDescriptor", { enumerable: true, get: function () { return guideCatalog_2.guideDescriptor; } });
function guideIdsForProject(moduleIds, includeGit, manager = "poetry", provider = "uv", templateId) {
    const selected = new Set(moduleIds);
    const domainGuides = [];
    if (templateId && templateCatalog_1.templateIds.includes(templateId)) {
        const descriptor = templateCatalog_1.templateCatalog.find((item) => item.id === templateId);
        if (descriptor && "guideParents" in descriptor)
            for (const id of descriptor.guideParents)
                domainGuides.push(`template-${id}`);
        domainGuides.push(("template-" + templateId));
    }
    return [
        "project-creator",
        "libraries",
        ...domainGuides,
        (manager === "uv" ? "uv-project" : manager),
        provider === "uv" ? "uv-python" : "python",
        "vscode",
        ...(includeGit ? ["git"] : []),
        ...moduleCatalog_1.moduleIds.filter((id) => selected.has(id)),
    ];
}
function renderGuideIndex(projectName, guideIds) {
    const categories = guideCatalog_1.guideCategories;
    const links = Object.entries(categories)
        .flatMap(([folder, title]) => {
        const guides = guideIds
            .map(guideCatalog_1.guideDescriptor)
            .filter((guide) => guide.fileName.startsWith(folder + "/"));
        return guides.length
            ? [
                `## ${title}\n\n` +
                    guides
                        .map((guide) => `- [${guide.title}](./${guide.fileName}) � ${guide.summary}`)
                        .join("\n"),
            ]
            : [];
    })
        .join("\n\n");
    return `# Project guides

Practical documentation for ${projectName}.

Start with your template for a first example, then your environment manager.
Run terminal commands from the folder containing pyproject.toml.
If a manager command is not recognized, see [VS Code](./project/vscode.md#tool-command-not-found).

${links}

These guides describe the generated setup. Commands assume dependencies are installed;
files-only projects should complete their manager's setup first.
Refresh Project Guides updates unedited generated guides and preserves your notes.
`;
}
function renderGuide(id, options) {
    if (id === "python" || id === "uv-python")
        return (0, guideTemplates_1.renderGuideTemplate)("python", guideValues(options));
    const body = (0, guideTemplates_1.renderGuideTemplate)(id, guideValues(options));
    if (!id.startsWith("template-") || !options.template)
        return body;
    const template = options.template;
    return (body +
        `\n## Custom library selection\n\nDirect runtime requirements selected for this project: ${template.runtimeDependencies.join(", ") || "none"}.\nAdditional requirements: ${template.additionalRequirements?.join(", ") || "none"}.\nDevelopment requirements from the template: ${template.devDependencies.join(", ") || "none"}.\nThe walkthrough above describes the full preset; use it only if its imports are selected.\nUnchecking a library removes its direct requirement from a new project; another selected library may still install it as a dependency.\nUse Change Template and Libraries to extend an existing project. It preserves existing dependencies.\nOptional example files are created only when requested in Project setup (unchecked by default).\n`);
}
function guideValues(options) {
    const manager = options.projectManager ?? "poetry";
    const folder = (0, managerPolicy_1.environmentFolder)(manager);
    const selected = new Set([
        ...(options.template?.runtimeDependencies ?? []),
        ...(options.template?.devDependencies ?? []),
        ...(options.template?.additionalRequirements ?? []),
        ...(options.modules?.flatMap((module) => [
            ...module.runtimeDependencies,
            ...module.devDependencies,
        ]) ?? []),
    ].map(tomlDocument_1.dependencyName));
    return {
        libraryTable: libraryCatalog_1.libraryGroups
            .map((group) => `### ${group.label}\n\n${group.detail}\n\n` +
            libraryCatalog_1.libraryCatalog
                .filter((lib) => lib.group === group.id)
                .map((lib) => `- **${lib.label}**${selected.has(lib.id) ? " — selected direct requirement" : ""}: ${lib.detail}`)
                .join("\n"))
            .join("\n\n"),
        ...(0, managerGuideContent_1.pythonGuideValues)(options),
        editorTaskTable: "| Task | Purpose and requirements |\n| --- | --- |\n" +
            editorTaskCatalog_1.editorTaskCatalog
                .map((task) => `| **${task.label}** | ${task.detail} |`)
                .join("\n"),
        projectName: options.projectName,
        packageName: options.packageName,
        run: (0, managerPolicy_1.runPrefix)(manager),
        install: (0, managerPolicy_1.installCommand)(manager),
        environmentFolder: folder,
        windowsPython: folder + (manager === "conda" ? "\\python.exe" : "\\Scripts\\python.exe"),
        linuxPython: folder + "/bin/python",
        pythonAndManager: "Python, " + (0, managerPolicy_1.managerLabel)(manager),
        addPsycopg: (0, managerPolicy_1.addDependencyCommand)(manager, '"psycopg[binary]"'),
        addPyodbc: (0, managerPolicy_1.addDependencyCommand)(manager, "pyodbc"),
        addPymysql: (0, managerPolicy_1.addDependencyCommand)(manager, "pymysql"),
    };
}
//# sourceMappingURL=guideContent.js.map