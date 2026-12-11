import { dependencyName } from "./tomlDocument";
import { libraryCatalog, libraryGroups } from "./libraryCatalog";

import { templateIds, templateCatalog } from "./templateCatalog";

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
  if (templateId && templateIds.includes(templateId)) {
    const descriptor = templateCatalog.find((item) => item.id === templateId);

    if (descriptor && "guideParents" in descriptor)
      for (const id of descriptor.guideParents)
        domainGuides.push(`template-${id}`);

    domainGuides.push(("template-" + templateId) as GuideId);
  }
  return [
    "project-creator",
    "libraries",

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
  const body = renderGuideTemplate(id, guideValues(options));

  if (!id.startsWith("template-") || !options.template) return body;

  const template = options.template as import("./models").TemplateDefinition;

  return (
    body +
    `\n## Custom library selection\n\nDirect runtime requirements selected for this project: ${template.runtimeDependencies.join(", ") || "none"}.\nAdditional requirements: ${template.additionalRequirements?.join(", ") || "none"}.\nDevelopment requirements from the template: ${template.devDependencies.join(", ") || "none"}.\nThe walkthrough above describes the full preset; use it only if its imports are selected.\nUnchecking a library removes its direct requirement from a new project; another selected library may still install it as a dependency.\nUse Change Template and Libraries to extend an existing project. It preserves existing dependencies.\nOptional example files are created only when requested in Project setup (unchecked by default).\n`
  );
}

export function guideValues(options: GuideOptions): Record<string, string> {
  const manager = options.projectManager ?? "poetry";
  const folder = environmentFolder(manager);
  const selected = new Set(
    [
      ...(options.template?.runtimeDependencies ?? []),
      ...(options.template?.devDependencies ?? []),
      ...(options.template?.additionalRequirements ?? []),
      ...(options.modules?.flatMap((module) => [
        ...module.runtimeDependencies,
        ...module.devDependencies,
      ]) ?? []),
    ].map(dependencyName),
  );

  return {
    libraryTable: libraryGroups
      .map(
        (group) =>
          `### ${group.label}\n\n${group.detail}\n\n` +
          libraryCatalog
            .filter((lib) => lib.group === group.id)
            .map(
              (lib) =>
                `- **${lib.label}**${selected.has(lib.id) ? " — selected direct requirement" : ""}: ${lib.detail}`,
            )
            .join("\n"),
      )
      .join("\n\n"),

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
