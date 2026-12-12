import { editorTaskCatalog } from "./editorTaskCatalog";
import { pickProjectSetup, SetupNameOptions } from "./projectSetupPreview";
import type {
  ModuleId,
  EditorOptions,
  LastSelections,
  ProjectActions,
} from "./models";

type SetupKey =
  | keyof ProjectActions
  | "formatOnSave"
  | "fixOnSave"
  | "extensions"
  | "tasks"
  | "debug";
export interface ProjectSetup {
  developmentIds?: ModuleId[];
  projectName?: string;
  actions: ProjectActions;
  editor: EditorOptions;
}

export async function chooseProjectSetup(
  _last: LastSelections,
  nameOptions?: SetupNameOptions,
): Promise<ProjectSetup | undefined> {
  const selection = await pickProjectSetup(undefined, false, nameOptions);
  if (!selection) return undefined;
  const mapping: Record<string, SetupKey> = {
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
  const taskIds = editorTaskCatalog
    .filter((task) => selection.has(`task:${task.id}`))
    .map((task) => task.id);

  return {
    developmentIds: [...selection]
      .filter((id) => id.startsWith("dev:"))
      .map((id) => id.slice(4) as ModuleId),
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
      taskIds:
        taskIds.length > 0 ? taskIds : keys.has("tasks") ? undefined : [],
      debug: keys.has("debug"),
      typeChecking: true,
      extensions: keys.has("extensions") ? "install" : "recommend",
    },
  };
}
