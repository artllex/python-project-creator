import { planDatabricksFiles } from "./databricksFiles";
import { moduleMetadata } from "./moduleCatalog";
import * as vscode from "vscode";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { ProjectOptions } from "./models";
import { WorkspaceAccess } from "./filePlan";

export { renderCi } from "./ciWorkflow";
import { renderCi } from "./ciWorkflow";

const digest = (text: string) =>
  createHash("sha256").update(text).digest("hex");
export async function writeModuleAssets(
  root: vscode.Uri,
  options: ProjectOptions,
  io: WorkspaceAccess,
): Promise<void> {
  if (
    options.modules.some((m) => m.id === "pyspark-local") &&
    options.modules.some((m) => m.id === "spark-connect")
  )
    throw new Error("Choose PySpark Local or Spark Connect Client, not both.");
  if (options.modules.some((m) => m.id === "databricks"))
    await planDatabricksFiles(
      root,
      options.projectName,
      options.packageName,
      options.databricks,
      io,
    );
  const files: Record<string, string> = {};
  if (
    options.modules.some((module) => module.id === "jupyter") &&
    !options.modules.some((module) => module.id === "databricks")
  )
    files["notebooks/start.ipynb"] =
      JSON.stringify(
        {
          cells: [
            {
              cell_type: "code",
              execution_count: null,
              metadata: { vscode: { languageId: "python" } },
              outputs: [],
              source: [],
            },
          ],
          metadata: {
            kernelspec: {
              name: "python3",
              display_name: "Python 3",
              language: "python",
            },
            language_info: { name: "python" },
          },
          nbformat: 4,
          nbformat_minor: 5,
        },
        null,
        1,
      ) + "\n";

  for (const module of options.modules) {
    if (moduleMetadata(module.id).assets) {
      const assets = JSON.parse(
        readFileSync(
          join(
            __dirname,
            "..",
            "resources",
            "module-assets",
            module.id + ".json",
          ),
          "utf8",
        ),
      ) as Record<string, string>;
      for (const [name, body] of Object.entries(assets))
        files[name.replaceAll("{{packageName}}", options.packageName)] =
          body.replaceAll("{{packageName}}", options.packageName);
    }
  }
  if (options.modules.some((m) => m.id === "github-actions")) {
    const pin = await io.readText(vscode.Uri.joinPath(root, ".python-version"));
    const body = renderCi(options, pin.trim());
    files[".github/workflows/ci.yml"] =
      `# ppc:ci sha256=${digest(body)}\n` + body;
  }
  const variables: Record<string, string[]> = {
    "ai-openai": ["OPENAI_API_KEY"],
    "ai-gemini": ["GEMINI_API_KEY"],
    "ai-anthropic": ["ANTHROPIC_API_KEY"],
    "ai-azure-openai": [
      "AZURE_OPENAI_API_KEY",
      "AZURE_OPENAI_ENDPOINT",
      "OPENAI_API_VERSION",
    ],
  };
  const envLines = [
    ...new Set(options.modules.flatMap((module) => variables[module.id] ?? [])),
  ].map((key) => `${key}=`);
  if (options.template.ai?.kerasBackend)
    envLines.push(`KERAS_BACKEND=${options.template.ai.kerasBackend}`);
  if (envLines.length)
    files[".env.example"] =
      (files[".env.example"] ?? "") + "\n" + envLines.join("\n") + "\n";
  for (const [name, body] of Object.entries(files)) {
    const uri = vscode.Uri.joinPath(root, name),
      exists = await io.uriExists(uri);
    if (exists) {
      const current = await io.readText(uri);
      if (name === ".github/workflows/ci.yml") {
        const match = /^# ppc:ci sha256=([a-f0-9]{64})\r?\n/.exec(current);
        if (
          !match ||
          digest(current.slice(match[0].length).replace(/\r\n/g, "\n")) !==
            match[1]
        )
          continue;
      } else if (name === ".env.example") {
        const missing = body
          .split("\n")
          .filter(
            (line) =>
              line.includes("=") &&
              !new RegExp(
                `^\\s*(?:export\\s+)?${line.split("=")[0]}\\s*=`,
                "m",
              ).test(current),
          );
        if (missing.length)
          await io.writeText(
            uri,
            current.trimEnd() + "\n" + missing.join("\n") + "\n",
          );
        continue;
      } else continue;
    }
    await io.createDirectory(
      vscode.Uri.joinPath(root, ...name.split("/").slice(0, -1)),
    );
    await io.writeText(uri, body);
  }
}
