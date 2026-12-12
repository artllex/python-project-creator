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
exports.presetDetail = presetDetail;
exports.pickPreset = pickPreset;
const moduleSections_1 = require("./moduleSections");
const vscode = __importStar(require("vscode"));
const wizardNavigation_1 = require("./wizardNavigation");
const templateCatalog_1 = require("./templateCatalog");
const presetVariants_1 = require("./presetVariants");
const tomlDocument_1 = require("./tomlDocument");
const libraryCatalog_1 = require("./libraryCatalog");
const moduleCatalog_1 = require("./moduleCatalog");
function presetDetail(template, _description) {
    const libraries = [
        ...template.runtimeDependencies,
        ...template.devDependencies,
    ].map((req) => libraryCatalog_1.libraryById.get((0, tomlDocument_1.dependencyName)(req) ?? ""));
    return `Libraries: ${libraries
        .filter((lib) => lib && !lib.capabilityId)
        .map((lib) => lib.label)
        .join(", ") || "none"}. Capabilities: ${[...new Set([...libraries.filter((lib) => lib?.capabilityId && (0, moduleSections_1.isFunctionalCapability)(lib.capabilityId)).map((lib) => lib.label), ...template.defaultModules.filter(moduleSections_1.isFunctionalCapability).map((id) => (0, moduleCatalog_1.moduleMetadata)(id).guide.title)])].join(", ") || "none preselected"}.`;
}
async function pickPreset(templates, initialId, keepLegacy = false, preferences, initialVariant) {
    const storage = preferences?.storage;
    const baseTemplate = templates.find((t) => t.id === "minimal");
    const drafts = (0, wizardNavigation_1.wizardDraft)("user-preset-drafts", () => []);
    const users = [
        ...(storage?.users(baseTemplate) ?? []),
        ...drafts.filter((draft) => !storage?.contains(draft.userPresetId)),
    ];
    const userByKey = (key) => users.find((t) => t.userPresetId === key);
    const createUser = async () => {
        const name = await (0, wizardNavigation_1.inputBox)({
            title: "New preset",
            prompt: "Name your preset; configure it in the following steps. The final screen saves only the preset, then returns here. No project is created.",
            ignoreFocusOut: true,
            validateInput: (value) => !value.trim()
                ? "Enter a name"
                : value.trim().length > 80
                    ? "Use at most 80 characters"
                    : storage?.hasLabel(value) ||
                        templates.some((template) => template.label.toLocaleLowerCase() ===
                            value.trim().toLocaleLowerCase())
                        ? "A preset with this name already exists"
                        : undefined,
        });
        if (!name || !storage)
            return undefined;
        const draft = (0, wizardNavigation_1.wizardDraft)("new-user-preset:" + name.trim(), () => storage.draft(baseTemplate, name.trim()));
        if (!drafts.some((t) => t.userPresetId === draft.userPresetId))
            drafts.push(draft);
        return draft;
    };
    const deleteUser = async () => {
        if (!storage)
            return;
        const candidates = storage.users(baseTemplate);
        if (!candidates.length) {
            void vscode.window.showInformationMessage("No user presets are available to delete.");
            return;
        }
        const selected = await vscode.window.showQuickPick(candidates.map((user) => ({
            label: user.label,
            key: user.userPresetId,
        })), {
            title: "Delete user preset",
            placeHolder: "Choose a preset to delete",
            ignoreFocusOut: true,
        });
        if (!selected)
            return;
        const answer = await vscode.window.showWarningMessage(`Delete preset "${selected.label}"? Existing projects will not be changed.`, { modal: true }, "Delete", "Cancel");
        if (answer !== "Delete")
            return;
        await storage.remove(selected.key);
        (0, wizardNavigation_1.discardPresetSession)(selected.key);
        for (let index = users.length - 1; index >= 0; index--)
            if (users[index].userPresetId === selected.key)
                users.splice(index, 1);
        for (let index = drafts.length - 1; index >= 0; index--)
            if (drafts[index].userPresetId === selected.key)
                drafts.splice(index, 1);
        if (preferences?.state.lastFamily === selected.key)
            preferences.state.lastFamily = undefined;
        await preferences?.reset?.(selected.key);
    };
    const initialFamily = initialId
        ? (0, presetVariants_1.presetFamilyId)(initialId)
        : preferences?.state.lastFamily;
    const variantFor = (family) => family === initialFamily &&
        initialVariant &&
        (0, presetVariants_1.validFamilyVariant)(family, initialVariant)
        ? initialVariant
        : (preferences?.state.variants[family] ??
            presetVariants_1.presetVariants[family]?.[0]?.id);
    const direct = new Set(["data-science", "econometrics"]);
    const resolve = (choice) => userByKey(choice.family) ??
        (choice.legacy
            ? templates.find((t) => t.id === choice.family)
            : direct.has(choice.family)
                ? templates.find((t) => t.id === choice.family)
                : (0, presetVariants_1.applyPresetVariant)(templates, choice.family, choice.variant));
    // The fallback retains the same choices for hosts without native QuickInput support.
    if (!vscode.QuickInputButtons?.Back) {
        const rows = [];
        for (const group of templateCatalog_1.presetGroups) {
            rows.push({
                label: group.label,
                kind: vscode.QuickPickItemKind.Separator,
            });
            for (const preset of group.presets) {
                const choice = { family: preset.id, variant: variantFor(preset.id) };
                const template = resolve(choice);
                rows.push({
                    label: (0, presetVariants_1.presetFamilyLabel)(preset.id, template.label),
                    template,
                    choice,
                    picked: preset.id === initialFamily,
                    detail: presetDetail(template, preset.description),
                });
            }
        }
        if (keepLegacy && initialId && !templateCatalog_1.visiblePresetIds.includes(initialFamily)) {
            const template = templates.find((t) => t.id === initialId);
            if (template) {
                rows.push({ label: "Current project (legacy preset)", kind: -1 });
                rows.push({
                    label: template.label,
                    template,
                    choice: { family: initialId, legacy: true },
                    picked: true,
                });
            }
        }
        for (const user of users)
            rows.push({
                label: user.label,
                template: user,
                choice: { family: user.userPresetId },
                picked: user.userPresetId === initialFamily,
            });
        if (storage) {
            rows.push({ label: "$(add) New preset", choice: { family: "new-user" } });
            rows.push({
                label: "$(trash) Delete user preset",
                choice: { family: "delete-user" },
            });
        }
        const selected = await (0, wizardNavigation_1.quickPick)(rows, {
            title: "Python Project Creator — Step 2: Project preset",
            canPickMany: false,
            matchOnDetail: true,
            ignoreFocusOut: true,
        });
        if (selected?.choice?.family === "delete-user") {
            await deleteUser();
            return pickPreset(templates, undefined, keepLegacy, preferences, initialVariant);
        }
        if (selected?.choice?.family === "new-user")
            return createUser();
        if (selected?.choice)
            await preferences?.save?.(selected.choice.family, selected.choice.variant);
        return selected?.template;
    }
    return (0, wizardNavigation_1.withNavigation)(async () => {
        const familyChoice = await (0, wizardNavigation_1.customStep)("preset-family", async (previous) => {
            for (;;) {
                let choice, back = false;
                const q = vscode.window.createQuickPick();
                q.title = "Python Project Creator — Step 2: Project preset";
                q.placeholder = "Select a project preset";
                q.ignoreFocusOut = true;
                q.canSelectMany = false;
                q.matchOnDetail = true;
                q.keepScrollPosition = true;
                const addButton = {
                    iconPath: new vscode.ThemeIcon("add"),
                    tooltip: "New preset",
                };
                const deleteButton = {
                    iconPath: new vscode.ThemeIcon("trash"),
                    tooltip: "Delete user preset",
                };
                q.buttons = [
                    ...((0, wizardNavigation_1.canGoBack)() ? [vscode.QuickInputButtons.Back] : []),
                    ...(storage ? [addButton, deleteButton] : []),
                ];
                const items = [];
                for (const group of templateCatalog_1.presetGroups) {
                    items.push({
                        id: "section:" + group.label,
                        label: group.label,
                        kind: vscode.QuickPickItemKind.Separator,
                    });
                    for (const preset of group.presets) {
                        const variants = direct.has(preset.id)
                            ? undefined
                            : presetVariants_1.presetVariants[preset.id], current = variantFor(preset.id);
                        const template = resolve({ family: preset.id, variant: current });
                        items.push({
                            id: preset.id,
                            family: preset.id,
                            label: (0, presetVariants_1.presetFamilyLabel)(preset.id, template.label),
                            description: variants?.find((v) => v.id === current)?.label,
                            detail: preset.description +
                                (variants
                                    ? " Variants: " +
                                        variants.map((v) => v.label).join(", ") +
                                        "."
                                    : ""),
                            buttons: storage
                                ? [
                                    {
                                        iconPath: new vscode.ThemeIcon("discard"),
                                        tooltip: "Restore preset defaults",
                                    },
                                ]
                                : [],
                        });
                    }
                }
                if (keepLegacy &&
                    initialId &&
                    !templateCatalog_1.visiblePresetIds.includes(initialFamily)) {
                    const template = templates.find((t) => t.id === initialId);
                    if (template) {
                        items.push({
                            id: "legacy-section",
                            label: "Current project (legacy preset)",
                            kind: -1,
                        });
                        items.push({
                            id: "legacy:" + initialId,
                            family: initialId,
                            legacy: true,
                            label: template.label,
                            detail: presetDetail(template, "Keep this recorded preset; requirements remain preserved."),
                        });
                    }
                }
                if (users.length)
                    items.push({
                        id: "users",
                        label: "My presets",
                        kind: vscode.QuickPickItemKind.Separator,
                    });
                for (const user of users)
                    items.push({
                        id: user.userPresetId,
                        family: user.userPresetId,
                        label: user.label,
                        detail: presetDetail(user, ""),
                        buttons: [
                            {
                                iconPath: new vscode.ThemeIcon("discard"),
                                tooltip: "Restore preset defaults",
                            },
                        ],
                    });
                q.items = items;
                const active = items.find((item) => previous?.family !== undefined &&
                    previous.family === item.family &&
                    !!previous?.legacy === !!item.legacy) ??
                    items.find((item) => item.family === initialFamily && item.kind !== -1) ??
                    items.find((item) => item.kind !== -1);
                if (active)
                    q.activeItems = [active];
                const result = await new Promise((resolvePromise) => {
                    const subs = [
                        q.onDidTriggerButton((button) => {
                            if (button === deleteButton) {
                                choice = { family: "delete-user" };
                                q.hide();
                                return;
                            }
                            if (button === addButton) {
                                choice = { family: "new-user" };
                                q.hide();
                                return;
                            }
                            back = true;
                            const item = q.activeItems[0];
                            if (item?.family)
                                choice = { family: item.family, legacy: item.legacy };
                            q.hide();
                        }),
                        ...(storage
                            ? [
                                q.onDidTriggerItemButton(async ({ item }) => {
                                    if (!item.family || q.enabled === false)
                                        return;
                                    q.enabled = false;
                                    try {
                                        await storage.reset(resolve({
                                            family: item.family,
                                            variant: variantFor(item.family),
                                        }));
                                        (0, wizardNavigation_1.forgetWizardChoices)("pick:Python Project Creator — Step 2.1: " +
                                            (0, presetVariants_1.presetFamilyLabel)(item.family, resolve({
                                                family: item.family,
                                                variant: variantFor(item.family),
                                            }).label));
                                        delete preferences.state.variants[item.family];
                                        await preferences?.reset?.(item.family);
                                        q.title = "Project preset — defaults restored";
                                    }
                                    catch {
                                        await vscode.window.showErrorMessage("Could not restore preset defaults. Try again.");
                                    }
                                    finally {
                                        q.enabled = true;
                                    }
                                }),
                            ]
                            : []),
                        q.onDidAccept(() => {
                            const item = q.selectedItems[0] ?? q.activeItems[0];
                            if (!item?.family)
                                return;
                            choice = {
                                family: item.family,
                                legacy: item.legacy,
                            };
                            q.hide();
                        }),
                        q.onDidHide(() => {
                            subs.forEach((sub) => sub.dispose());
                            q.dispose();
                            resolvePromise(choice);
                        }),
                    ];
                    q.show();
                });
                if (result?.family === "delete-user") {
                    await deleteUser();
                    continue;
                }
                if (back)
                    (0, wizardNavigation_1.goBack)(result);
                return result;
            }
        });
        if (!familyChoice)
            return undefined;
        if (familyChoice.family === "new-user")
            return createUser();
        let choice = familyChoice;
        if (!choice.legacy && choice.family === "machine-learning") {
            const current = (0, presetVariants_1.decodeMlModels)(variantFor(choice.family)) ?? [
                ...presetVariants_1.mlModelIds,
            ];
            const selected = await (0, wizardNavigation_1.quickPick)(presetVariants_1.mlModelIds.map((id) => ({
                id,
                label: id,
                picked: current.includes(id),
                detail: presetDetail((0, presetVariants_1.applyPresetVariant)(templates, choice.family, id), ""),
            })), {
                title: "Python Project Creator — Step 2.1: Machine Learning models",
                placeHolder: "Select model libraries; customise further in Step 3",
                canPickMany: true,
                ignoreFocusOut: true,
                matchOnDetail: true,
            });
            if (!selected)
                return undefined;
            choice = {
                ...choice,
                variant: (0, presetVariants_1.encodeMlModels)(selected.map((item) => item.id)),
            };
        }
        const variants = presetVariants_1.presetVariants[choice.family];
        if (!choice.legacy &&
            !direct.has(choice.family) &&
            choice.family !== "machine-learning" &&
            variants) {
            const current = variantFor(choice.family);
            const base = (0, presetVariants_1.applyPresetVariant)(templates, choice.family, current);
            const selected = await (0, wizardNavigation_1.quickPick)(variants.map((variant) => ({
                id: variant.id,
                label: variant.label,
                picked: variant.id === current,
                detail: presetDetail((0, presetVariants_1.applyPresetVariant)(templates, choice.family, variant.id), variant.description),
            })), {
                title: `Python Project Creator — Step 2.1: ${(0, presetVariants_1.presetFamilyLabel)(choice.family, base.label)} variant`,
                placeHolder: "Choose one starting variant",
                ignoreFocusOut: true,
                matchOnDetail: true,
            });
            if (!selected)
                return undefined;
            choice = { ...choice, variant: selected.id };
        }
        const selected = resolve(choice);
        if (!choice.legacy)
            await preferences?.save?.(choice.family, choice.variant);
        return selected;
    });
}
//# sourceMappingURL=presetPicker.js.map