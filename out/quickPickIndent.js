"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.indentQuickPick = indentQuickPick;
// Native QuickPick trims ordinary leading spaces from detail lines.
// Derive both indents from depth and strip prior padding on every repaint.
function indentQuickPick(item, depth) {
    const width = depth * 4;
    return {
        ...item,
        label: " ".repeat(width) + item.label.trimStart(),
        ...(item.detail !== undefined
            ? { detail: "\u00a0".repeat(width) + item.detail.trimStart() }
            : {}),
    };
}
//# sourceMappingURL=quickPickIndent.js.map