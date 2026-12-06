import { posix } from "node:path";
import * as vscode from "vscode";

import {
  guidePaths,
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

  if (!overwriteGuides) {
    for (const [oldPath, newPath] of Object.entries(guidePaths)) {
      const oldUri = vscode.Uri.joinPath(guidesUri, oldPath),
        newUri = vscode.Uri.joinPath(guidesUri, newPath);
      if (!(await io.uriExists(oldUri))) continue;
      const originalContent = await io.readText(oldUri);
      const content = originalContent.replace(
        /(\]\()([^\s)]+)(\))/g,
        (_match, open: string, href: string, close: string) => {
          if (/^(?:[a-z]+:|#|\/)/i.test(href)) return open + href + close;
          const [file, anchor] = href.split("#");
          const target = posix.normalize(file);
          return (
            open +
            posix.relative(
              posix.dirname(newPath),
              guidePaths[target] ?? target,
            ) +
            (anchor ? "#" + anchor : "") +
            close
          );
        },
      );
      if (await io.uriExists(newUri)) {
        if ((await io.readText(newUri)) !== content)
          throw new Error(
            `Conflicting guide copies: ${oldPath} and ${newPath}. Both were preserved.`,
          );
      } else {
        await io.createDirectory(
          vscode.Uri.joinPath(guidesUri, newPath.split("/")[0]),
        );
        await io.writeText(newUri, content);
      }
      await io.deleteFile(oldUri);
    }
  }
  await Promise.all(
    ids.map(async (id) => {
      const descriptor = guideDescriptor(id);
      const uri = vscode.Uri.joinPath(guidesUri, descriptor.fileName);
      if (!overwriteGuides && (await io.uriExists(uri))) {
        return;
      }
      await io.createDirectory(
        vscode.Uri.joinPath(guidesUri, descriptor.fileName.split("/")[0]),
      );
      await io.writeText(uri, renderGuide(id, options));
    }),
  );

  const indexUri = vscode.Uri.joinPath(guidesUri, "README.md");
  if (!overwriteGuides && (await io.uriExists(indexUri))) {
    const original = await io.readText(indexUri);
    let current = original;
    for (const [oldPath, newPath] of Object.entries(guidePaths))
      current = current
        .replaceAll(`](${oldPath})`, `](${newPath})`)
        .replaceAll(`](./${oldPath})`, `](./${newPath})`);
    if (current !== original) await io.writeText(indexUri, current);
    const categories: Record<string, string> = {
      project: "Project",
      environment: "Environment",
      templates: "Templates",
      development: "Development",
      capabilities: "Capabilities",
    };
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
