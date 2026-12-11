"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderTemplateExample = renderTemplateExample;
exports.writeTemplateExample = writeTemplateExample;
const vscode = __importStar(require("vscode"));
const tomlDocument_1 = require("./tomlDocument");
function renderTemplateExample(options) {
    const selected = new Set(options.template.runtimeDependencies.map(tomlDocument_1.dependencyName));
    const first = [
        ...options.template.runtimeDependencies,
        ...options.template.devDependencies,
    ][0];
    let body = "print(sum([10, 20, 12]))\n";
    if (first)
        body = `from importlib.metadata import version\n\nprint(version(${JSON.stringify((0, tomlDocument_1.dependencyName)(first))}))\n`;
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
async function writeTemplateExample(root, options, io) {
    if (!options.actions.generateExample)
        return;
    const folder = vscode.Uri.joinPath(root, "examples");
    const uri = vscode.Uri.joinPath(folder, `${options.template.id.replaceAll("-", "_")}.py`);
    // Repeated setup and template changes never overwrite user examples.
    if (await io.uriExists(uri))
        return;
    await io.createDirectory(folder);
    await io.writeText(uri, renderTemplateExample(options));
}
//# sourceMappingURL=templateExample.js.map