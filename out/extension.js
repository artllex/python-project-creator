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
exports.activate = activate;
exports.deactivate = deactivate;
const projectCreatedNotice_1 = require("./projectCreatedNotice");
const embeddedFormatting_1 = require("./embeddedFormatting");
const projectNotebooks_1 = require("./projectNotebooks");
const databricksCommand_1 = require("./databricksCommand");
const refreshGuidesCommand_1 = require("./refreshGuidesCommand");
const projectInterpreter_1 = require("./projectInterpreter");
const vscode = __importStar(require("vscode"));
const toolInstallation_1 = require("./toolInstallation");
const addModuleCommand_1 = require("./addModuleCommand");
const createProjectCommand_1 = require("./createProjectCommand");
const NEW_PROJECT_COMMAND = "pythonProjectCreator.newProject";
const ADD_MODULE_COMMAND = "pythonProjectCreator.addModule";
function activate(context) {
    const output = vscode.window.createOutputChannel("Python Project Creator");
    context.subscriptions.push(output, vscode.commands.registerCommand("pythonProjectCreator.configureDatabricks", () => (0, databricksCommand_1.configureDatabricksCommand)(output, context)), vscode.commands.registerCommand("pythonProjectCreator.refreshGuides", () => (0, refreshGuidesCommand_1.refreshGuidesCommand)(context, output)), vscode.commands.registerCommand("pythonProjectCreator.useProjectInterpreter", () => (0, projectInterpreter_1.useProjectInterpreter)(output, true)), vscode.commands.registerCommand("pythonProjectCreator.configureToolInstallation", toolInstallation_1.configureToolInstallation), vscode.commands.registerCommand(NEW_PROJECT_COMMAND, () => (0, createProjectCommand_1.createProjectCommand)(context, output)), vscode.commands.registerCommand("pythonProjectCreator.configureTemplate", () => (0, addModuleCommand_1.addModuleCommand)(context, output, true)), vscode.commands.registerCommand(ADD_MODULE_COMMAND, () => (0, addModuleCommand_1.addModuleCommand)(context, output)));
    (0, projectInterpreter_1.registerProjectInterpreterSelection)(context, output);
    (0, projectNotebooks_1.registerProjectNotebooks)(context, output);
    (0, embeddedFormatting_1.registerEmbeddedFormatting)(context, output);
    (0, projectCreatedNotice_1.registerProjectCreatedNotice)(context, output);
}
function deactivate() {
    // Resources are disposed through ExtensionContext subscriptions.
}
//# sourceMappingURL=extension.js.map