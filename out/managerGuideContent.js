"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pythonGuideValues = pythonGuideValues;
const managerPolicy_1 = require("./managerPolicy");
function pythonGuideValues(options) {
    const provider = options.pythonProvider ?? "uv";
    const minor = options.pythonVersion.split(".").slice(0, 2).join(".");
    const commands = {
        uv: "uv python list --only-installed\nuv python find --managed-python",
        poetry: `poetry python list --managed ${minor}`,
        pdm: "pdm python list",
        hatch: `hatch python show\nhatch python find ${minor}`,
        conda: "conda run --no-capture-output --prefix .conda python --version",
        existing: "Use the full interpreter path you selected to run python --version.",
    };
    const notes = {
        poetry: "Poetry marks Python installation as experimental. Its version catalogue can lag other providers.\n",
        hatch: "Hatch offers named distributions, commonly minor lines. An exact patch is reused when installed; unsupported exact requests fail rather than installing a different patch. Choose uv, PDM or an existing interpreter for a patch Hatch does not offer.\n",
        conda: "Conda installs Python in .conda and also manages the project environment. It is not combined with another Python provider.\n",
    };
    return {
        pythonVersion: options.pythonVersion,
        pythonProviderLabel: provider === "existing"
            ? "Existing Python interpreter"
            : (0, managerPolicy_1.managerLabel)(provider),
        selectedInterpreter: options.pythonExecutable
            ? `Selected interpreter: ${options.pythonExecutable}.\n`
            : "",
        pythonInspect: commands[provider],
        pythonProviderNote: notes[provider] ?? "",
    };
}
//# sourceMappingURL=managerGuideContent.js.map