import { GuideOwnership } from "./guideOwnership";
import { migrateLegacyGuides } from "./guideMigration";
import { guideCategories } from "./guideCatalog";
import * as vscode from "vscode";

import {
  guidePaths,
  GuideId,
  guideDescriptor,
  guideIdsForProject,
  renderGuide,
  renderGuideIndex,
  guideValues,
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
  await writeGuides(
    rootUri,
    options,
    environmentGuides(options, ids),
    true,
    io,
  );
  await updateProjectStructure(rootUri, options, io);
}

export async function updateProjectDocumentation(
  rootUri: vscode.Uri,
  options: ProjectOptions,
  includeGit: boolean,
  io: WorkspaceAccess = workspaceAccess,
): Promise<{ preserved: string[] }> {
  const ids = guideIdsForProject(
    moduleIds(options.modules),
    includeGit,
    options.projectManager ?? "poetry",
    options.pythonProvider ?? "uv",
    options.template.id,
  );
  const result = await writeGuides(
    rootUri,
    options,
    environmentGuides(options, ids),
    false,
    io,
  );
  await ensureReadmeGuideLink(rootUri, io);
  await updateProjectStructure(rootUri, options, io);
  return result;
}

async function writeGuides(
  rootUri: vscode.Uri,
  options: ProjectOptions,
  ids: readonly GuideId[],
  overwriteGuides: boolean,
  io: WorkspaceAccess,
): Promise<{ preserved: string[] }> {
  const guidesUri = vscode.Uri.joinPath(rootUri, "docs", "guides");
  await io.createDirectory(guidesUri);

  const ownership = await GuideOwnership.load(rootUri, io);
  if (!overwriteGuides) await migrateLegacyGuides(guidesUri, io);
  await Promise.all(
    ids.map(async (id) => {
      const descriptor = guideDescriptor(id);
      const uri = vscode.Uri.joinPath(guidesUri, descriptor.fileName);
      const content = renderGuide(id, options);
      if (
        !overwriteGuides &&
        (await io.uriExists(uri)) &&
        !ownership.canReplace(
          descriptor.fileName,
          await io.readText(uri),
          content,
          id,
          guideValues(options),
        )
      )
        return;
      await io.createDirectory(
        vscode.Uri.joinPath(guidesUri, descriptor.fileName.split("/")[0]),
      );
      await io.writeText(uri, content);
      ownership.record(descriptor.fileName, content);
    }),
  );

  const indexUri = vscode.Uri.joinPath(guidesUri, "README.md");
  if (!overwriteGuides && (await io.uriExists(indexUri))) {
    const original = await io.readText(indexUri);
    const next = renderGuideIndex(options.projectName, ids);
    if (ownership.canReplace("README.md", original, next)) {
      await io.writeText(indexUri, next);
      ownership.record("README.md", next);
      await ownership.save();
      return { preserved: [...ownership.preserved] };
    }
    let current = original;
    for (const [oldPath, newPath] of Object.entries(guidePaths))
      current = current
        .replaceAll(`](${oldPath})`, `](${newPath})`)
        .replaceAll(`](./${oldPath})`, `](./${newPath})`);
    if (current !== original) await io.writeText(indexUri, current);
    const categories = guideCategories;
    if (!/^## /m.test(current)) {
      const groups = new Map<string, string[]>();
      const rest = current
        .split(/\r?\n/)
        .filter((line) => {
          const match = /^- \[[^\]]+\]\(\.?\/?([^\s)]+)\)/.exec(line);
          const folder = match?.[1].split("/")[0];
          if (!folder || !categories[folder]) return true;
          groups.set(folder, [...(groups.get(folder) ?? []), line]);
          return false;
        })
        .join("\n")
        .trimEnd();
      current =
        rest +
        "\n\n" +
        Object.entries(categories)
          .filter(([folder]) => groups.has(folder))
          .map(
            ([folder, title]) =>
              `## ${title}\n\n${groups.get(folder)!.join("\n")}`,
          )
          .join("\n\n") +
        "\n";
    }
    for (const guide of ids.map(guideDescriptor)) {
      if (
        current.includes(`](${guide.fileName})`) ||
        current.includes(`](./${guide.fileName})`)
      )
        continue;
      const title = categories[guide.fileName.split("/")[0]];
      const heading = `## ${title}`;
      const link = `- [${guide.title}](./${guide.fileName}) � ${guide.summary}\n`;
      const at = current.indexOf(heading + "\n");
      if (at < 0) current = current.trimEnd() + `\n\n${heading}\n\n${link}`;
      else {
        const next = current.indexOf("\n## ", at + heading.length);
        const insert = next < 0 ? current.length : next;
        current =
          current.slice(0, insert).trimEnd() +
          "\n" +
          link +
          "\n" +
          current.slice(insert);
      }
    }
    if (current !== original) await io.writeText(indexUri, current);
  } else {
    const content = renderGuideIndex(options.projectName, ids);
    await io.writeText(indexUri, content);
    ownership.record("README.md", content);
  }
  await ownership.save();
  return { preserved: [...ownership.preserved] };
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

  const originalReadme = await io.readText(readmeUri);
  let current = originalReadme;
  for (const [oldPath, newPath] of Object.entries(guidePaths))
    current = current
      .replaceAll(`](docs/guides/${oldPath})`, `](docs/guides/${newPath})`)
      .replaceAll(`](./docs/guides/${oldPath})`, `](./docs/guides/${newPath})`);
  if (current !== originalReadme) await io.writeText(readmeUri, current);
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

function environmentGuides(options: ProjectOptions, ids: GuideId[]): GuideId[] {
  return options.localEnvironment === false
    ? ids.filter(
        (id) =>
          ![
            "uv-project",
            "uv-python",
            "python",
            "poetry",
            "pdm",
            "hatch",
            "conda",
          ].includes(id),
      )
    : ids;
}
