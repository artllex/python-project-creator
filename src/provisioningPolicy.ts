import { ModuleId, ProjectActions } from "./models";

export interface ProvisioningPolicy {
  configureQuarto: boolean;
  configurePreCommit: boolean;
  requireGitRuntime: boolean;
  installPackages: boolean;
}

export function buildProvisioningPolicy(
  lifecycleModuleIds: readonly ModuleId[],
  actions: ProjectActions,
  gitRepositoryExists: boolean,
): ProvisioningPolicy {
  const modules = new Set(lifecycleModuleIds);
  const configurePreCommit = modules.has("pre-commit");

  return {
    configureQuarto: modules.has("quarto"),
    configurePreCommit,
    requireGitRuntime:
      actions.initializeGit || (configurePreCommit && gitRepositoryExists),
    installPackages: actions.installPackages,
  };
}
