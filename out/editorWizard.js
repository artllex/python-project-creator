"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.chooseProjectSetup = chooseProjectSetup;
const editorTaskCatalog_1 = require("./editorTaskCatalog");
const projectSetupPreview_1 = require("./projectSetupPreview");
async function chooseProjectSetup(_last, nameOptions) {
    const selection = await (0, projectSetupPreview_1.pickProjectSetup)(undefined, false, nameOptions);
    if (!selection)
        return undefined;
    const mapping = {
        git: "initializeGit",
        packages: "installPackages",
        open: "openInVscode",
        format: "formatOnSave",
        fix: "fixOnSave",
        extensions: "extensions",
        tasks: "tasks",
        debug: "debug",
    };
    const keys = new Set([...selection].map((id) => mapping[id]));
    const taskIds = editorTaskCatalog_1.editorTaskCatalog
        .filter((task) => selection.has(`task:${task.id}`))
        .map((task) => task.id);
    return {
        developmentIds: [...selection]
            .filter((id) => id.startsWith("dev:"))
            .map((id) => id.slice(4)),
        projectName: [...selection].find((id) => id.startsWith("name:"))?.slice(5),
        actions: {
            generateExample: selection.has("template-example"),
            initializeGit: keys.has("initializeGit"),
            installPackages: keys.has("installPackages"),
            openInVscode: keys.has("openInVscode"),
        },
        editor: {
            formatOnSave: keys.has("formatOnSave") ? "format" : "off",
            fixOnSave: keys.has("fixOnSave"),
            documents: true,
            web: true,
            tasks: taskIds.length > 0 || keys.has("tasks"),
            taskIds: taskIds.length > 0 ? taskIds : keys.has("tasks") ? undefined : [],
            debug: keys.has("debug"),
            typeChecking: true,
            extensions: keys.has("extensions") ? "install" : "recommend",
        },
    };
}
//# sourceMappingURL=editorWizard.js.map