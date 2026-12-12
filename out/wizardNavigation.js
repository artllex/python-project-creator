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
exports.openDialog = exports.inputBox = exports.quickPick = exports.bulkButtons = exports.WizardBack = void 0;
exports.setChoiceMemory = setChoiceMemory;
exports.forgetWizardChoices = forgetWizardChoices;
exports.readChoice = readChoice;
exports.choiceValues = choiceValues;
exports.saveChoice = saveChoice;
exports.withNavigation = withNavigation;
exports.navigationStep = navigationStep;
exports.discardPresetSession = discardPresetSession;
exports.returnToPresets = returnToPresets;
exports.canGoBack = canGoBack;
exports.goBack = goBack;
exports.customStep = customStep;
exports.bulkAction = bulkAction;
exports.stageTitle = stageTitle;
exports.wizardDraft = wizardDraft;
const groupedModulePick_1 = require("./groupedModulePick");
const presetMemoryValues_1 = require("./presetMemoryValues");
const node_async_hooks_1 = require("node:async_hooks");
const vscode = __importStar(require("vscode"));
const sessions = new node_async_hooks_1.AsyncLocalStorage();
// Explicit allowlist: never persist arbitrary inputs, executable paths, connection fields or credentials.
const rememberedPickTitles = new Set(Object.keys(presetMemoryValues_1.pickValues));
function setChoiceMemory(scope, values = {}, save = async () => { }) {
    const session = sessions.getStore();
    if (session)
        session.memory = scope
            ? { scope, values: (0, presetMemoryValues_1.safeChoiceValues)(values), save }
            : undefined;
}
function forgetWizardChoices(prefix) {
    const session = sessions.getStore();
    if (!session)
        return;
    for (const key of session.snapshots.keys())
        if (key.startsWith(prefix) || key.includes(":" + prefix))
            session.snapshots.delete(key);
}
function readChoice(key) {
    return sessions.getStore()?.memory?.values[key];
}
function choiceValues() {
    return { ...sessions.getStore()?.memory?.values };
}
async function saveChoice(key, value) {
    if (key !== "setup" &&
        key !== "on-save" &&
        key !== "python-version" &&
        key !== "local-configuration" &&
        !rememberedPickTitles.has(key))
        return;
    const memory = sessions.getStore()?.memory;
    if (!memory)
        return;
    Object.assign(memory.values, (0, presetMemoryValues_1.safeChoiceValues)({ ...memory.values, [key]: value }));
    await memory.save({ ...memory.values });
}
class WizardBack extends Error {
}
exports.WizardBack = WizardBack;
async function withNavigation(run) {
    const existing = sessions.getStore();
    if (existing)
        return run();
    const session = {
        entries: [],
        cursor: 0,
        replayUntil: 0,
        snapshots: new Map(),
        drafts: new Map(),
    };
    return sessions.run(session, async () => {
        for (;;) {
            session.cursor = 0;
            try {
                return await run();
            }
            catch (error) {
                if (!(error instanceof WizardBack))
                    throw error;
                session.replayUntil = Math.max(0, (session.current ?? 0) - 1);
            }
        }
    });
}
async function navigationStep(key, run) {
    const session = sessions.getStore();
    if (!session)
        return run(undefined);
    if (session.memory)
        key = session.memory.scope + ":" + key;
    const index = session.cursor++;
    const entry = session.entries[index];
    const previous = session.snapshots.get(key);
    if (index < session.replayUntil && entry?.key === key)
        return previous;
    session.current = index;
    const result = await run(previous);
    session.entries[index] = { key, value: result };
    session.snapshots.set(key, result);
    return result;
}
function discardPresetSession(key) {
    const session = sessions.getStore();
    if (!session)
        return;
    for (const snapshot of session.snapshots.keys())
        if (snapshot.startsWith(key + ":"))
            session.snapshots.delete(snapshot);
    for (const [draftKey, value] of session.drafts)
        if (draftKey.startsWith(key + ":") ||
            (value &&
                typeof value === "object" &&
                "userPresetId" in value &&
                value.userPresetId === key))
            session.drafts.delete(draftKey);
}
function returnToPresets() {
    const session = sessions.getStore();
    if (!session)
        throw new Error("No active wizard");
    const index = session.entries.findIndex((entry) => entry.key === "preset-family" ||
        entry.key === "pick:Python Project Creator — Step 2: Project preset");
    if (index < 0)
        throw new Error("Preset step is unavailable");
    session.current = index + 1;
    session.snapshots.delete("input:New preset");
    session.snapshots.delete("preset-family");
    throw new WizardBack();
}
function canGoBack() {
    return (sessions.getStore()?.current ?? 0) > 0;
}
function goBack(value) {
    const s = sessions.getStore();
    if (!s || s.current === undefined)
        throw new Error("No active wizard step.");
    const existing = s.entries[s.current];
    s.entries[s.current] = { key: existing.key, value };
    s.snapshots.set(existing.key, value);
    throw new WizardBack();
}
// Step keys are installed before showing a custom input, including a first visit.
async function customStep(key, run) {
    return navigationStep(key, async (previous) => {
        const s = sessions.getStore();
        if (s?.current !== undefined) {
            s.entries[s.current] = { key, value: previous };
        }
        return run(previous);
    });
}
const bulkButtons = () => [
    {
        iconPath: new vscode.ThemeIcon("check-all"),
        tooltip: "Select all (matching filter when used)",
    },
    {
        iconPath: new vscode.ThemeIcon("clear-all"),
        tooltip: "Deselect all (matching filter when used)",
    },
];
exports.bulkButtons = bulkButtons;
function bulkAction(button) {
    if (button.tooltip?.startsWith("Select all"))
        return true;
    if (button.tooltip?.startsWith("Deselect all"))
        return false;
    return undefined;
}
function backHandler() {
    const session = sessions.getStore();
    return (value) => session ? sessions.run(session, () => goBack(value)) : goBack(value);
}
function identity(item) {
    return String(item.id ??
        item.module?.id ??
        item.template?.id ??
        item.profile ??
        item.value ??
        item.label);
}
const nativeAvailable = () => !!vscode.QuickInputButtons?.Back;
exports.quickPick = (async (items, options = {}, token) => {
    const remembered = rememberedPickTitles.has(options.title)
        ? readChoice(options.title)
        : undefined;
    const prepare = (list) => {
        if (!Array.isArray(remembered))
            return list;
        return list
            .map((item) => ({
            ...item,
            picked: options.saveOptions && ["format", "fix"].includes(identity(item))
                ? options.saveOptions.includes(identity(item))
                : remembered.includes(identity(item)),
        }))
            .sort((a, b) => options.canPickMany ||
            list.some((item) => item.kind === vscode.QuickPickItemKind.Separator)
            ? 0
            : Number(b.picked) - Number(a.picked));
    };
    const remember = async (result) => {
        if (result !== undefined && rememberedPickTitles.has(options.title))
            await saveChoice(options.title, (Array.isArray(result) ? result : [result]).map(identity));
        return result;
    };
    if (!sessions.getStore() || !nativeAvailable())
        return remember(await vscode.window.showQuickPick(prepare(await items), options, token));
    return remember(await customStep("pick:" + options.title, async (previous) => {
        const requestBack = backHandler();
        const list = prepare(await items);
        if (options.canPickMany && /Step [45]:/.test(options.title ?? ""))
            return (0, groupedModulePick_1.groupedModulePick)(list, {
                ...options,
                gitDisabled: Array.isArray(readChoice("setup")) &&
                    !readChoice("setup").includes("git"),
            }, previous, requestBack, token);
        const q = vscode.window.createQuickPick();
        Object.assign(q, {
            title: options.title,
            placeholder: options.placeHolder,
            canSelectMany: !!options.canPickMany,
            ignoreFocusOut: options.ignoreFocusOut,
            matchOnDetail: options.matchOnDetail,
            matchOnDescription: options.matchOnDescription,
        });
        if (options.versionInput !== undefined) {
            q.value = previous?.pythonVersion ?? options.versionInput;
            if ("sortByLabel" in q)
                Reflect.set(q, "sortByLabel", false);
        }
        const wanted = previous === undefined
            ? undefined
            : new Set((Array.isArray(previous) ? previous : [previous]).map(identity));
        q.items = list.map((item) => ({
            ...item,
            picked: wanted ? wanted.has(identity(item)) : item.picked,
            ...(options.versionInput !== undefined ? { alwaysShow: true } : {}),
        }));
        // createQuickPick does not apply QuickPickItem.picked as showQuickPick does.
        if (q.canSelectMany)
            q.selectedItems = q.items.filter((item) => item.kind !== vscode.QuickPickItemKind.Separator && item.picked);
        q.buttons = [
            ...(canGoBack() ? [vscode.QuickInputButtons.Back] : []),
            ...(q.canSelectMany ? (0, exports.bulkButtons)() : []),
        ];
        if (!q.canSelectMany) {
            const active = q.items.find((item) => previous !== undefined
                ? identity(item) === identity(previous)
                : item.picked);
            if (active)
                q.activeItems = [active];
        }
        return new Promise((resolve, reject) => {
            let result, back = false;
            const subscriptions = [
                q.onDidAccept(() => {
                    if (options.versionInput !== undefined) {
                        const item = q.selectedItems[0];
                        if (!item)
                            return;
                        const error = item.id === "existing" || item.id === "databricks"
                            ? undefined
                            : options.validateVersion(q.value.trim());
                        if (error) {
                            q.title = String(error);
                            return;
                        }
                        result = { ...item, pythonVersion: q.value.trim() };
                        q.hide();
                        return;
                    }
                    result = q.canSelectMany
                        ? [...q.selectedItems]
                        : q.selectedItems[0];
                    q.hide();
                }),
                q.onDidTriggerButton((button) => {
                    if (button === vscode.QuickInputButtons.Back) {
                        back = true;
                        result = q.canSelectMany
                            ? [...q.selectedItems]
                            : q.activeItems[0];
                        if (options.versionInput !== undefined && result)
                            result = { ...result, pythonVersion: q.value };
                        q.hide();
                        return;
                    }
                    const action = bulkAction(button);
                    if (action === undefined)
                        return;
                    const filter = q.value.toLowerCase();
                    const selected = new Set(q.selectedItems);
                    for (const item of q.items) {
                        if (item.kind === vscode.QuickPickItemKind.Separator)
                            continue;
                        if (filter &&
                            ![item.label, item.description, item.detail]
                                .join(" ")
                                .toLowerCase()
                                .includes(filter))
                            continue;
                        action ? selected.add(item) : selected.delete(item);
                    }
                    q.selectedItems = [...selected];
                }),
                q.onDidHide(() => {
                    subscriptions.forEach((s) => s.dispose());
                    q.dispose();
                    if (back) {
                        try {
                            requestBack(result);
                        }
                        catch (error) {
                            reject(error);
                        }
                    }
                    else
                        resolve(result);
                }),
            ];
            if (token)
                subscriptions.push(token.onCancellationRequested(() => q.hide()));
            q.show();
        });
    }));
});
exports.inputBox = (async (options = {}, token) => {
    if (!sessions.getStore() || !nativeAvailable())
        return vscode.window.showInputBox(options, token);
    return customStep("input:" + options.title, async (previous) => {
        const requestBack = backHandler();
        const q = vscode.window.createInputBox();
        Object.assign(q, {
            title: options.title,
            prompt: options.prompt,
            value: previous ?? options.value ?? "",
            placeholder: options.placeHolder,
            password: options.password,
            ignoreFocusOut: options.ignoreFocusOut,
        });
        q.buttons = canGoBack() ? [vscode.QuickInputButtons.Back] : [];
        return new Promise((resolve, reject) => {
            let result, back = false;
            const subs = [
                q.onDidAccept(async () => {
                    const value = q.value;
                    const error = await options.validateInput?.(value);
                    if (value !== q.value)
                        return;
                    if (error) {
                        q.validationMessage = error;
                        return;
                    }
                    result = value;
                    q.hide();
                }),
                q.onDidTriggerButton(() => {
                    back = true;
                    result = q.value;
                    q.hide();
                }),
                q.onDidChangeValue(() => {
                    q.validationMessage = undefined;
                }),
                q.onDidHide(() => {
                    subs.forEach((s) => s.dispose());
                    q.dispose();
                    if (back) {
                        try {
                            requestBack(result);
                        }
                        catch (error) {
                            reject(error);
                        }
                    }
                    else
                        resolve(result);
                }),
            ];
            if (token)
                subs.push(token.onCancellationRequested(() => q.hide()));
            q.show();
        });
    });
});
const openDialog = (options) => navigationStep("folder:" + options?.title, (previous) => Promise.resolve(vscode.window.showOpenDialog({
    ...options,
    defaultUri: previous?.[0] ?? options?.defaultUri,
})));
exports.openDialog = openDialog;
function stageTitle(step, title) {
    return sessions.getStore()
        ? `Python Project Creator — Step ${step}: ${title}`
        : title;
}
function wizardDraft(key, initial) {
    const session = sessions.getStore();
    if (!session)
        return initial();
    if (session.memory)
        key = session.memory.scope + ":" + key;
    if (!session.drafts.has(key))
        session.drafts.set(key, initial());
    return session.drafts.get(key);
}
//# sourceMappingURL=wizardNavigation.js.map