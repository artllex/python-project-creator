import * as vscode from "vscode";
import type { ProjectOptions } from "./models";
import { dependencyName } from "./tomlDocument";
import type { WorkspaceAccess } from "./filePlan";

export function renderTemplateExample(options: ProjectOptions): string {
  const selected = new Set(
    options.template.runtimeDependencies.map(dependencyName),
  );
  const first = [
    ...options.template.runtimeDependencies,
    ...options.template.devDependencies,
  ][0];
  let body = "print(sum([10, 20, 12]))\n";
  if (first)
    body = `from importlib.metadata import version\n\nprint(version(${JSON.stringify(dependencyName(first))}))\n`;
  if (selected.has("scikit-learn"))
    body = `from sklearn.datasets import load_iris
from sklearn.dummy import DummyClassifier

X, y = load_iris(return_X_y=True)
model = DummyClassifier(strategy="most_frequent").fit(X, y)
print(model.predict(X[:3]))
`;
  else if (selected.has("pymc"))
    body = `import pymc as pm

with pm.Model():
    value = pm.Normal("value", mu=0, sigma=1)
    sample = pm.draw(value, draws=3, random_seed=42)
print(sample)
`;
  else if (selected.has("pandas"))
    body = `import pandas as pd

values = pd.Series([10, 20, 12], name="amount")
print(values.sum())
`;
  else if (selected.has("numpy"))
    body = `import numpy as np

print(np.array([10, 20, 12]).sum())
`;
  return `"""Short optional ${options.template.label} example; run from the project root.
Uses only available selections; no external data, training pipeline or downloads.
"""\n\n${body}`;
}
export async function writeTemplateExample(
  root: vscode.Uri,
  options: ProjectOptions,
  io: WorkspaceAccess,
) {
  if (!options.actions.generateExample) return;
  const folder = vscode.Uri.joinPath(root, "examples");
  const uri = vscode.Uri.joinPath(
    folder,
    `${options.template.id.replaceAll("-", "_")}.py`,
  );
  // Repeated setup and template changes never overwrite user examples.
  if (await io.uriExists(uri)) return;
  await io.createDirectory(folder);
  await io.writeText(uri, renderTemplateExample(options));
}
