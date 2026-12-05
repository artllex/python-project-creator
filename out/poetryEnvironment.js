"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createPoetryEnvironment = createPoetryEnvironment;
const tooling_1 = require("./tooling");
async function createPoetryEnvironment(options, target, runtime, executable, output, token) {
    const run = (args) => (0, tooling_1.runTarget)(target, executable, args, output, token, (0, tooling_1.projectPath)(target));
    await run(["config", "virtualenvs.in-project", "true", "--local"]);
    await run(["env", "use", runtime.executable]);
    await run(["lock"]);
    if (options.actions.installPackages)
        await run(["install"]);
    // createProjectEnvironment verifies the exact Python through the local executable for every manager.
}
//# sourceMappingURL=poetryEnvironment.js.map