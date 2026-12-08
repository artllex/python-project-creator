import { editorTaskCatalog } from "./editorTaskCatalog";
import { renderGuideTemplate } from "./guideTemplates";
import {
  runPrefix,
  managerLabel,
  installCommand,
  environmentFolder,
  addDependencyCommand,
} from "./managerPolicy";
import { pythonGuideValues, GuideOptions } from "./managerGuideContent";
import type { ModuleId } from "./models";

import { moduleIds as allModuleIds } from "./moduleCatalog";
import { guideCategories, guideDescriptor } from "./guideCatalog";
import type { GuideId } from "./guideCatalog";
export { guidePaths, guideDescriptor } from "./guideCatalog";
export type { GuideId, GuideDescriptor } from "./guideCatalog";

export function guideIdsForProject(
  moduleIds: readonly ModuleId[],
  includeGit: boolean,
  manager: import("./models").ProjectManager = "poetry",
  provider: import("./models").PythonProvider = "uv",
  templateId?: string,
): GuideId[] {
  const selected = new Set(moduleIds);
  const domainGuides: GuideId[] = [];
  if (
    templateId &&
    [
      "minimal",
      "data-science",
      "machine-learning",
      "bayesian-marketing",
      "package",
    ].includes(templateId)
  ) {
    if (["machine-learning", "bayesian-marketing"].includes(templateId))
      domainGuides.push("template-data-science");
    domainGuides.push(("template-" + templateId) as GuideId);
  }
  return [
    "project-creator",
    ...domainGuides,
    (manager === "uv" ? "uv-project" : manager) as GuideId,
    provider === "uv" ? "uv-python" : "python",
    "vscode",
    ...(includeGit ? (["git"] as GuideId[]) : []),
    ...allModuleIds.filter((id) => selected.has(id)),
  ];
}

export function renderGuideIndex(
  projectName: string,
  guideIds: readonly GuideId[],
): string {
  const categories = guideCategories;
  const links = Object.entries(categories)
    .flatMap(([folder, title]) => {
      const guides = guideIds
        .map(guideDescriptor)
        .filter((guide) => guide.fileName.startsWith(folder + "/"));
      return guides.length
        ? [
            `## ${title}\n\n` +
              guides
                .map(
                  (guide) =>
                    `- [${guide.title}](./${guide.fileName}) � ${guide.summary}`,
                )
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

export function renderGuide(id: GuideId, options: GuideOptions): string {
  if (id === "python" || id === "uv-python")
    return renderGuideTemplate("python", guideValues(options));
  return renderGuideTemplate(id, guideValues(options));
}

export function guideValues(options: GuideOptions): Record<string, string> {
  const manager = options.projectManager ?? "poetry";
  const folder = environmentFolder(manager);
  return {
    ...pythonGuideValues(options),
    editorTaskTable:
      "| Task | Purpose and requirements |\n| --- | --- |\n" +
      editorTaskCatalog
        .map((task) => `| **${task.label}** | ${task.detail} |`)
        .join("\n"),
    projectName: options.projectName,
    packageName: options.packageName,
    run: runPrefix(manager),
    install: installCommand(manager),
    environmentFolder: folder,
    windowsPython:
      folder + (manager === "conda" ? "\\python.exe" : "\\Scripts\\python.exe"),
    linuxPython: folder + "/bin/python",
    pythonAndManager: "Python, " + managerLabel(manager),
    addPsycopg: addDependencyCommand(manager, '"psycopg[binary]"'),
    addPyodbc: addDependencyCommand(manager, "pyodbc"),
    addPymysql: addDependencyCommand(manager, "pymysql"),
  };
}
