"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readPresetPreferences = readPresetPreferences;
const presetVariants_1 = require("./presetVariants");
const KEY = "pythonProjectCreator.presetPreferences";
function readPresetPreferences(context, enabled = true) {
    const raw = enabled
        ? context.globalState.get(KEY, {})
        : {};
    const variants = {};
    for (const [family, id] of Object.entries(raw?.variants ?? {}))
        if (Object.prototype.hasOwnProperty.call(presetVariants_1.presetVariants, family) &&
            (0, presetVariants_1.validFamilyVariant)(family, id))
            variants[family] = id;
    const state = {
        lastFamily: typeof raw?.lastFamily === "string" ? raw.lastFamily : undefined,
        variants,
    };
    return {
        state,
        reset: async (family) => {
            delete state.variants[family];
            await context.globalState.update(KEY, {
                lastFamily: state.lastFamily,
                variants: { ...state.variants },
            });
        },
        save: enabled
            ? async (family, variant) => {
                if (state.lastFamily === family &&
                    (!variant || state.variants[family] === variant))
                    return;
                state.lastFamily = family;
                if (variant)
                    state.variants[family] = variant;
                await context.globalState.update(KEY, {
                    lastFamily: family,
                    variants: { ...state.variants },
                });
            }
            : undefined,
    };
}
//# sourceMappingURL=presetPreferences.js.map