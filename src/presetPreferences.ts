import type * as vscode from "vscode";
import {
  presetVariants,
  validFamilyVariant,
  type PresetPreferences,
  type PresetPreferenceState,
} from "./presetVariants";
const KEY = "pythonProjectCreator.presetPreferences";
export function readPresetPreferences(
  context: vscode.ExtensionContext,
  enabled = true,
): PresetPreferences {
  const raw = enabled
    ? context.globalState.get<Partial<PresetPreferenceState>>(KEY, {})
    : {};
  const variants: Record<string, string> = {};
  for (const [family, id] of Object.entries(raw?.variants ?? {}))
    if (
      Object.prototype.hasOwnProperty.call(presetVariants, family) &&
      validFamilyVariant(family, id)
    )
      variants[family] = id;
  const state: PresetPreferenceState = {
    lastFamily:
      typeof raw?.lastFamily === "string" ? raw.lastFamily : undefined,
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
          if (
            state.lastFamily === family &&
            (!variant || state.variants[family] === variant)
          )
            return;
          state.lastFamily = family;
          if (variant) state.variants[family] = variant;
          await context.globalState.update(KEY, {
            lastFamily: family,
            variants: { ...state.variants },
          });
        }
      : undefined,
  };
}
