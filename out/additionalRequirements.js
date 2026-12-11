"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseAdditionalRequirements = parseAdditionalRequirements;
exports.validAdditionalRequirements = validAdditionalRequirements;
const tomlDocument_1 = require("./tomlDocument");
const requirement = /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?(?:\[[A-Za-z0-9._-]+(?:\s*,\s*[A-Za-z0-9._-]+)*\])?(?:\s*(?:===|~=|==|!=|<=|>=|<|>)\s*[0-9][A-Za-z0-9.!*+_-]*(?:\s*,\s*(?:===|~=|==|!=|<=|>=|<|>)\s*[0-9][A-Za-z0-9.!*+_-]*)*)?$/;
function parseAdditionalRequirements(text) {
    if (text.length > 262144)
        throw new Error("Package list exceeds 256 KiB.");
    let entries;
    if (text.trim().startsWith("[")) {
        const value = JSON.parse(text);
        if (!Array.isArray(value))
            throw new Error("JSON must contain an array of requirement strings.");
        entries = value;
    }
    else {
        const source = text
            .split(/\r?\n/)
            .map((line) => line.replace(/\s+#.*$|^\s*#.*$/g, ""))
            .join("\n");
        const parts = [];
        let depth = 0, start = 0;
        for (let i = 0; i < source.length; i++) {
            if (source[i] === "[")
                depth++;
            if (source[i] === "]")
                depth--;
            if (source[i] === "\n" ||
                (source[i] === "," &&
                    depth === 0 &&
                    !/^[\s]*[<>=!~]/.test(source.slice(i + 1)))) {
                parts.push(source.slice(start, i));
                start = i + 1;
            }
        }
        parts.push(source.slice(start));
        entries = parts;
    }
    if (entries.some((value) => typeof value !== "string"))
        throw new Error("Every requirement must be a string.");
    const values = entries
        .map((value) => value.trim())
        .filter(Boolean);
    if (values.length > 200)
        throw new Error("At most 200 additional requirements are supported.");
    for (const value of values)
        if (!requirement.test(value) || !(0, tomlDocument_1.dependencyName)(value))
            throw new Error(`Unsupported requirement: ${value}. Use package names, extras and version bounds. URLs, paths, markers and pip options are not imported.`);
    const merged = new Map();
    for (const value of [...new Set(values)]) {
        const match = /^([A-Za-z0-9._-]+)(?:\[([^\]]+)\])?(.*)$/.exec(value);
        const key = (0, tomlDocument_1.dependencyName)(value);
        const previous = merged.get(key) ?? {
            name: match[1],
            extras: new Set(),
            bounds: new Set(),
            original: value,
            count: 0,
        };
        match[2]?.split(",").forEach((extra) => previous.extras.add(extra.trim()));
        if (match[3].trim())
            previous.bounds.add(match[3].trim());
        previous.count++;
        merged.set(key, previous);
    }
    return [...merged.values()].map((item) => item.count === 1
        ? item.original
        : item.name +
            (item.extras.size ? `[${[...item.extras].join(",")}]` : "") +
            [...item.bounds].join(","));
}
function validAdditionalRequirements(value) {
    if (!Array.isArray(value) || !value.every((v) => typeof v === "string"))
        return false;
    try {
        return (JSON.stringify(parseAdditionalRequirements(JSON.stringify(value))) ===
            JSON.stringify(value));
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=additionalRequirements.js.map