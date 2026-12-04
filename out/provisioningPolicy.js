"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildProvisioningPolicy = buildProvisioningPolicy;
function buildProvisioningPolicy(lifecycleModuleIds, actions, gitRepositoryExists) {
    const modules = new Set(lifecycleModuleIds);
    const configurePreCommit = modules.has("pre-commit");
    return {
        configureQuarto: modules.has("quarto"),
        configurePreCommit,
        requireGitRuntime: actions.initializeGit || (configurePreCommit && gitRepositoryExists),
        installPackages: actions.installPackages,
    };
}
//# sourceMappingURL=provisioningPolicy.js.map