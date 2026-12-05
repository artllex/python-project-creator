import * as vscode from "vscode";

import {
  GuideId,
  guideDescriptor,
  guideIdsForProject,
  renderGuide,
  renderGuideIndex,
} from "./guideContent";
import { moduleIds } from "./moduleGraph";
import { ProjectOptions } from "./models";
import { WorkspaceAccess, workspaceAccess } from "./filePlan";

import { updateProjectStructure } from "./projectStructure";

const GUIDE_INDEX_LINK = "docs/guides/README.md";

export async function createProjectDocumentation(
  rootUri: vscode.Uri,
  options: ProjectOptions,
  includeGit: boolean,
  io: WorkspaceAccess = workspaceAccess,
): Promise<void> {
  const ids = guideIdsForProject(
    moduleIds(options.modules),
    includeGit,
    options.projectManager ?? "poetry",
    options.pythonProvider ?? "uv",
    options.template.id,
  );
  await writeGuides(rootUri, options, ids, true, io);
  await updateProjectStructure(rootUri, options, io);
}

export async function updateProjectDocumentation(
  rootUri: vscode.Uri,
  options: ProjectOptions,
  includeGit: boolean,
  io: WorkspaceAccess = workspaceAccess,
): Promise<void> {
  const ids = guideIdsForProject(
    moduleIds(options.modules),
    includeGit,
    options.projectManager ?? "poetry",
    options.pythonProvider ?? "uv",
    options.template.id,
  );
  await writeGuides(rootUri, options, ids, false, io);
  await ensureReadmeGuideLink(rootUri, io);
  await updateProjectStructure(rootUri, options, io);
}

async function writeGuides(
  rootUri: vscode.Uri,
  options: ProjectOptions,
  ids: readonly GuideId[],
  overwriteGuides: boolean,
  io: WorkspaceAccess,
): Promise<void> {
  const guidesUri = vscode.Uri.joinPath(rootUri, "docs", "guides");
  await io.createDirectory(guidesUri);

  await Promise.all(
    ids.map(async (id) => {
      const descriptor = guideDescriptor(id);
      const uri = vscode.Uri.joinPath(guidesUri, descriptor.fileName);
      if (!overwriteGuides && (await io.uriExists(uri))) {
        return;
      }
      await io.writeText(uri, renderGuide(id, options));
    }),
  );

  const indexUri = vscode.Uri.joinPath(guidesUri, "README.md");
  if (!overwriteGuides && (await io.uriExists(indexUri))) {
    const current = await io.readText(indexUri);
    const missing = ids
      .map(guideDescriptor)
      .filter(
        (guide) =>
          !current.includes(`](${guide.fileName})`) &&
          !current.includes(`](./${guide.fileName})`),
      )
      .map((guide) => `- [${guide.title}](${guide.fileName})`);
    if (missing.length)
      await io.writeText(
        indexUri,
        current + "\n\n" + missing.join("\n") + "\n",
      );
  } else {
    await io.writeText(indexUri, renderGuideIndex(options.projectName, ids));
  }
}

async function ensureReadmeGuideLink(
  rootUri: vscode.Uri,
  io: WorkspaceAccess,
): Promise<void> {
  const readmeUri = vscode.Uri.joinPath(rootUri, "README.md");
  if (!(await io.uriExists(readmeUri))) {
    await io.writeText(readmeUri, renderGuideLinkSection());
    return;
  }

  const current = await io.readText(readmeUri);
  if (current.includes(GUIDE_INDEX_LINK)) {
    return;
  }

  await io.writeText(
    readmeUri,
    `${current.trimEnd()}\n\n\n${renderGuideLinkSection()}`,
  );
}

function renderGuideLinkSection(): string {
  return `# Documentation\n\n## Project guides\n\nPractical guides: ${GUIDE_INDEX_LINK}\n`;
}
