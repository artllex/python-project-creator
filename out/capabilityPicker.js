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
exports.chooseCapabilities = chooseCapabilities;
const moduleSections_1 = require("./moduleSections");
const wizardNavigation_1 = require("./wizardNavigation");
const vscode = __importStar(require("vscode"));
const moduleCatalog_1 = require("./moduleCatalog");
async function chooseCapabilities(modules, initial = []) {
    const items = [];
    for (const label of moduleCatalog_1.capabilityGroups) {
        const members = modules.filter((module) => module.category === "capability" &&
            (0, moduleSections_1.isFunctionalCapability)(module.id) &&
            (0, moduleCatalog_1.moduleMetadata)(module.id).group === label);
        if (!members.length)
            continue;
        items.push({ label, kind: vscode.QuickPickItemKind.Separator });
        for (const module of members)
            items.push({
                label: module.label,
                detail: module.description,
                picked: initial.includes(module.id),
                module,
            });
    }
    const selected = await (0, wizardNavigation_1.quickPick)(items, {
        title: "Python Project Creator — Step 4: Project capabilities",
        placeHolder: "Preset recommendations are selected; change any capability before continuing.",
        canPickMany: true,
        ignoreFocusOut: true,
    });
    return selected?.filter((item) => item.module).map((item) => item.module.id);
}
//# sourceMappingURL=capabilityPicker.js.map