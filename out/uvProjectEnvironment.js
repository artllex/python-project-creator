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
exports.createUvProjectEnvironment = createUvProjectEnvironment;
const vscode = __importStar(require("vscode"));
const workspaceFs_1 = require("./workspaceFs");
const tooling_1 = require("./tooling");
async function createUvProjectEnvironment(options, target, runtime, executable, output, token) {
    const run = (args) => (0, tooling_1.runTarget)(target, executable, args, output, token, (0, tooling_1.projectPath)(target));
    if (!(await (0, workspaceFs_1.uriExists)(vscode.Uri.joinPath(target.projectUri, ".venv"))))
        await run(["venv", "--python", runtime.executable, ".venv"]);
    await run(["lock", "--python", runtime.executable]);
    if (options.actions.installPackages)
        await run(["sync", "--locked", "--python", runtime.executable]);
    // The shared environment adapter verifies the exact Python version after synchronization.
}
//# sourceMappingURL=uvProjectEnvironment.js.map