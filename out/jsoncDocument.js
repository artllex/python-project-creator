"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseJsoncObject = parseJsoncObject;
exports.mergeJsoncDefaults = mergeJsoncDefaults;
exports.mergeJsoncRecommendations = mergeJsoncRecommendations;
exports.mergeJsoncNamedEntries = mergeJsoncNamedEntries;
exports.jsoncEntryHashes = jsoncEntryHashes;
const node_crypto_1 = require("node:crypto");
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
// A label/name is never proof of ownership. Refresh only entries with a matching recorded hash.
function mergeJsoncNamedEntries(text, key, identity, desired, owned = {}) {
    const root = tree(text);
    const array = property(root, key);
    if (!array)
        return mergeJsoncDefaults(text, { [key]: desired });
    if (array.type !== "array")
        throw new Error(`Invalid ${key} array.`);
    const current = (0, jsonc_parser_1.getNodeValue)(array);
    const names = new Set();
    for (const entry of current) {
        if (!entry ||
            typeof entry !== "object" ||
            typeof entry[identity] !== "string")
            throw new Error(`Invalid ${key} entry.`);
        const name = entry[identity];
        if (names.has(name))
            throw new Error(`Duplicate ${key} entry: ${name}.`);
        names.add(name);
    }
    const normalize = (value) => {
        if (Array.isArray(value))
            return "[" + value.map(normalize).join(",") + "]";
        if (value && typeof value === "object")
            return ("{" +
                Object.entries(value)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([k, v]) => JSON.stringify(k) + ":" + normalize(v))
                    .join(",") +
                "}");
        return JSON.stringify(value);
    };
    const missing = [];
    for (const entry of desired) {
        const name = entry[identity];
        const old = current.find((candidate) => candidate[identity] === name);
        if (old && normalize(old) !== normalize(entry)) {
            const node = array.children[current.indexOf(old)];
            const raw = text.slice(node.offset, node.offset + node.length);
            if (owned[name] === entryHash(raw)) {
                text =
                    text.slice(0, node.offset) +
                        JSON.stringify(entry) +
                        text.slice(node.offset + node.length);
                // Offsets changed: merge the remaining entries against a fresh tree.
                return mergeJsoncNamedEntries(text, key, identity, desired, owned);
            }
            throw new Error(`Existing ${key} entry '${name}' differs. Rename it or reconcile it manually; no configuration was updated.`);
        }
        if (!old)
            missing.push(JSON.stringify(entry));
    }
    return insert(text, array, missing);
}
const entryHash = (raw) => (0, node_crypto_1.createHash)("sha256").update(raw).digest("hex");
function jsoncEntryHashes(text, key, identity) {
    const array = property(tree(text), key);
    const hashes = Object.create(null);
    for (const node of array?.children ?? []) {
        const value = (0, jsonc_parser_1.getNodeValue)(node);
        if (typeof value[identity] === "string")
            hashes[value[identity]] = entryHash(text.slice(node.offset, node.offset + node.length));
    }
    return hashes;
}
//# sourceMappingURL=jsoncDocument.js.map