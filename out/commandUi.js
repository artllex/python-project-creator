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
exports.showCommandError = showCommandError;
exports.describeCommandError = describeCommandError;
const processRunner_1 = require("./processRunner");
const vscode = __importStar(require("vscode"));
async function showCommandError(output, prefix, error) {
    output.show(true);
    const message = describeCommandError(error);
    output.appendLine(`\nERROR: ${message}`);
    const selection = await vscode.window.showErrorMessage(`${prefix}: ${message}`, "Show output");
    if (selection === "Show output") {
        output.show(true);
    }
}
function describeCommandError(error) {
    const fallback = error instanceof Error ? error.message : String(error);
    if (!(error instanceof processRunner_1.ProcessExecutionError))
        return fallback;
    const details = error.result.stderr + "\n" + error.result.stdout;
    // Classify known errors; never copy arbitrary output (URLs/credentials) into notifications.
    if (/network timeout|failed to download[\s\S]*timed out|operation timed out|UV_HTTP_TIMEOUT/i.test(details)) {
        const pkg = /Failed to download [`']([A-Za-z0-9._-]+)(?:==[^`']*)?[`']/.exec(details)?.[1];
        return `Package download timed out${pkg ? ` (${pkg})` : ""}. Check your network or proxy and retry. For uv, increase UV_HTTP_TIMEOUT (for example to 120 seconds). See Output for full details.`;
    }
    if (/certificate|UnknownIssuer|CERTIFICATE_VERIFY_FAILED/i.test(details))
        return "Download failed because the server certificate could not be verified. Check certificate/proxy configuration. See Output for details.";
    if (/No solution found|dependencies are unsatisfiable|version solving failed/i.test(details))
        return "The selected package requirements conflict or do not support this Python version/platform. See Output for dependency details.";
    return fallback + ". See Output for full details.";
}
//# sourceMappingURL=commandUi.js.map