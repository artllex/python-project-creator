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
exports.toolInstallationMode = toolInstallationMode;
exports.configureToolInstallation = configureToolInstallation;
const vscode = __importStar(require("vscode"));
function toolInstallationMode() {
    return vscode.workspace
        .getConfiguration("pythonProjectCreator")
        .get("toolInstallationMode", "uv") === "direct"
        ? "direct"
        : "uv";
}
async function configureToolInstallation() {
    const current = toolInstallationMode();
    const selected = await vscode.window.showQuickPick([
        {
            label: "With uv",
            id: "uv",
            description: current === "uv" ? "Current" : undefined,
            detail: "Install Poetry, PDM and Hatch as isolated uv tools.",
        },
        {
            label: "Direct installation",
            id: "direct",
            description: current === "direct" ? "Current" : undefined,
            detail: "Hatch standalone; Poetry/PDM in dedicated environments using Python and pip. No uv bootstrap.",
        },
    ], {
        title: "Python Project Creator — Tool installation mode",
        placeHolder: "How should missing manager tools be installed?",
        ignoreFocusOut: true,
    });
    if (!selected)
        return;
    await vscode.workspace
        .getConfiguration("pythonProjectCreator")
        .update("toolInstallationMode", selected.id, vscode.ConfigurationTarget.Global);
}
//# sourceMappingURL=toolInstallation.js.map