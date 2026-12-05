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
import { readText, uriExists, writeText } from "./workspaceFs";

import { updateProjectStructure } from "./projectStructure";

const GUIDE_INDEX_LINK = "docs/guides/README.md";

export async function createProjectDocumentation(
  rootUri: vscode.Uri,
  options: ProjectOptions,
  includeGit: boolean,
): Promise<void> {
  const ids = guideIdsForProject(
    moduleIds(options.modules),
    includeGit,
    options.projectManager ?? "poetry",
    options.pythonProvider ?? "uv",
  );
  await writeGuides(rootUri, options, ids, true);
  await updateProjectStructure(rootUri, options);
}

export async function updateProjectDocumentation(
  rootUri: vscode.Uri,
  options: ProjectOptions,
  includeGit: boolean,
): Promise<void> {
  const ids = guideIdsForProject(
    moduleIds(options.modules),
    includeGit,
    options.projectManager ?? "poetry",
    options.pythonProvider ?? "uv",
  );
  await writeGuides(rootUri, options, ids, false);
  await ensureReadmeGuideLink(rootUri);
  await updateProjectStructure(rootUri, options);
}

async function writeGuides(
  rootUri: vscode.Uri,
  options: ProjectOptions,
  ids: readonly GuideId[],
  overwriteGuides: boolean,
): Promise<void> {
  const guidesUri = vscode.Uri.joinPath(rootUri, "docs", "guides");
  await vscode.workspace.fs.createDirectory(guidesUri);

  await Promise.all(
    ids.map(async (id) => {
      const descriptor = guideDescriptor(id);
      const uri = vscode.Uri.joinPath(guidesUri, descriptor.fileName);
      if (!overwriteGuides && (await uriExists(uri))) {
        return;
      }
      await writeText(uri, renderGuide(id, options));
    }),
  );

  const indexUri = vscode.Uri.joinPath(guidesUri, "README.md");
  if (!overwriteGuides && (await uriExists(indexUri))) {
    const current = await readText(indexUri);
    const missing = ids
      .map(guideDescriptor)
      .filter((guide) => !current.includes(`](${guide.fileName})`))
      .map((guide) => `- [${guide.title}](${guide.fileName})`);
    if (missing.length)
      await writeText(indexUri, current + "\n\n" + missing.join("\n") + "\n");
  } else {
    await writeText(indexUri, renderGuideIndex(options.projectName, ids));
  }
}

async function ensureReadmeGuideLink(rootUri: vscode.Uri): Promise<void> {
  const readmeUri = vscode.Uri.joinPath(rootUri, "README.md");
  if (!(await uriExists(readmeUri))) {
    await writeText(readmeUri, renderGuideLinkSection());
    return;
  }

  const current = await readText(readmeUri);
  if (current.includes(GUIDE_INDEX_LINK)) {
    return;
  }

  await writeText(
    readmeUri,
    `${current.trimEnd()}\n\n\n${renderGuideLinkSection()}`,
  );
}

function renderGuideLinkSection(): string {
  return `# Documentation\n\n## Project guides\n\nPractical guides: ${GUIDE_INDEX_LINK}\n`;
}
