"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseJsoncObject = parseJsoncObject;
exports.mergeJsoncDefaults = mergeJsoncDefaults;
exports.mergeJsoncRecommendations = mergeJsoncRecommendations;
const jsonc_parser_1 = require("jsonc-parser");
// Parse with the same JSONC grammar used by VS Code. Only insert at tree
// boundaries; never reserialize existing user values, comments or whitespace.
function tree(text) {
    const errors = [];
    const source = text.replace(/^\uFEFF/, " ");
    const root = (0, jsonc_parser_1.parseTree)(source, errors, { allowTrailingComma: true });
    if (errors.length || !root || root.type !== "object") {
        throw new Error("Invalid JSONC. Existing configuration will not be overwritten.");
    }
    const validate = (node) => {
        if (node.type === "object") {
            const keys = new Set();
            for (const property of node.children ?? []) {
                const key = property.children[0].value;
                if (keys.has(key))
                    throw new Error(`Invalid JSONC: duplicate key ${key}.`);
                keys.add(key);
            }
        }
        node.children?.forEach(validate);
    };
    validate(root);
    return root;
}
function property(node, key) {
    return node.children?.find((child) => child.children?.[0].value === key)
        ?.children?.[1];
}
function parseJsoncObject(text) {
    return (0, jsonc_parser_1.getNodeValue)(tree(text));
}
function insert(text, node, values) {
    if (!values.length)
        return text;
    const close = node.offset + node.length - 1;
    const last = node.children?.at(-1);
    const end = last ? last.offset + last.length : node.offset + 1;
    const scanner = (0, jsonc_parser_1.createScanner)(text.slice(end, close), true);
    const hasComma = scanner.scan() === 5 /* SyntaxKind.CommaToken */;
    const prefix = last && !hasComma
        ? text.slice(0, end) + "," + text.slice(end, close)
        : text.slice(0, close);
    const nl = text.includes("\r\n") ? "\r\n" : "\n";
    const result = prefix +
        (prefix.endsWith("\n") ? "" : nl) +
        values.map((value) => `  ${value},`).join(nl) +
        nl +
        text.slice(close);
    tree(result);
    return result;
}
function mergeJsoncDefaults(text, desired) {
    tree(text);
    const merge = (keys, defaults) => {
        for (const [key, value] of Object.entries(defaults)) {
            let parent = tree(text);
            for (const part of keys)
                parent = property(parent, part);
            const current = property(parent, key);
            if (!current) {
                text = insert(text, parent, [
                    `${JSON.stringify(key)}: ${JSON.stringify(value)}`,
                ]);
            }
            else if (current.type === "object" &&
                value !== null &&
                typeof value === "object" &&
                !Array.isArray(value)) {
                merge([...keys, key], value);
            }
            // Manual values, including null, arrays and false, always win.
        }
    };
    merge([], desired);
    return text;
}
function mergeJsoncRecommendations(text, desired) {
    const root = tree(text);
    const current = property(root, "recommendations");
    const unwanted = property(root, "unwantedRecommendations");
    const strings = (node, label) => {
        if (!node)
            return [];
        if (node.type !== "array" ||
            node.children?.some((child) => child.type !== "string")) {
            throw new Error(`Invalid ${label} array.`);
        }
        return (0, jsonc_parser_1.getNodeValue)(node);
    };
    const have = new Set(strings(current, "recommendations").map((value) => value.toLowerCase()));
    const blocked = new Set(strings(unwanted, "unwantedRecommendations").map((value) => value.toLowerCase()));
    const added = desired.filter((value) => {
        const key = value.toLowerCase();
        if (have.has(key) || blocked.has(key))
            return false;
        have.add(key);
        return true;
    });
    return current
        ? insert(text, current, added.map((value) => JSON.stringify(value)))
        : mergeJsoncDefaults(text, { recommendations: added });
}
//# sourceMappingURL=jsoncDocument.js.map