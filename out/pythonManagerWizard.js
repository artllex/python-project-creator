"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.choosePythonProvider = choosePythonProvider;
const wizardNavigation_1 = require("./wizardNavigation");
const executablePicker_1 = require("./executablePicker");
const tooling_1 = require("./tooling");
async function choosePythonProvider(target) {
    const items = [
        {
            label: "Existing Python",
            id: "existing",
            description: "Use an interpreter already installed in the target environment",
        },
        ...tooling_1.managers.map((id) => ({
            label: (0, tooling_1.managerLabel)(id),
            id: id,
            description: id === "conda"
                ? "Used for both Python and project management; skips the next manager question"
                : id === "poetry"
                    ? "Download Python (Poetry marks this feature experimental)"
                    : "Download and manage Python versions",
        })),
    ];
    const selected = await (0, wizardNavigation_1.quickPick)(items, {
        title: "Python Project Creator — Step 7: Python manager",
        placeHolder: "Who installs or supplies the Python interpreter?",
        ignoreFocusOut: true,
    });
    if (!selected)
        return undefined;
    if (selected.id === "existing") {
        const executable = await (0, executablePicker_1.chooseExecutable)(target, "Existing Python interpreter");
        if (!executable?.trim())
            return undefined;
        return {
            provider: "existing",
            executable: executable.trim(),
        };
    }
    return { provider: selected.id };
}
//# sourceMappingURL=pythonManagerWizard.js.map