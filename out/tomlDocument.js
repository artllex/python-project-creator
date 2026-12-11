"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasTomlSection = hasTomlSection;
exports.tomlSection = tomlSection;
exports.readTomlStringFromSection = readTomlStringFromSection;
exports.hasTomlArrayInSection = hasTomlArrayInSection;
exports.inferPoetryPackageInclude = inferPoetryPackageInclude;
exports.readTomlStringArray = readTomlStringArray;
exports.dependencyName = dependencyName;
exports.mergeTomlStringArrayInSection = mergeTomlStringArrayInSection;
exports.insertBeforeBuildSystem = insertBeforeBuildSystem;
exports.ensureHatchDirectReferences = ensureHatchDirectReferences;
const { parse: parseToml } = require("smol-toml");
const punct = new Set(["[", "]", "{", "}", "=", ","]);
function tokenize(content) {
    const tokens = [];
    let i = 0;
    while (i < content.length) {
        const start = i, c = content[i];
        if (/\s/.test(c)) {
            i++;
            continue;
        }
        if (c === "#") {
            while (i < content.length && content[i] !== "\n")
                i++;
            continue;
        }
        if (c === '"' || c === "'") {
            const delim = content.startsWith(c.repeat(3), i) ? c.repeat(3) : c;
            i += delim.length;
            let closed = false;
            while (i < content.length) {
                if (c === '"' && content[i] === "\\") {
                    i += 2;
                    continue;
                }
                if (content.startsWith(delim, i)) {
                    i += delim.length;
                    if (delim.length === 3) {
                        let extra = 0;
                        while (extra < 2 && content[i] === c) {
                            extra++;
                            i++;
                        }
                    }
                    closed = true;
                    break;
                }
                if (delim.length === 1 && /[\r\n]/.test(content[i]))
                    throw new Error("Unterminated TOML string.");
                i++;
            }
            if (!closed)
                throw new Error("Unterminated TOML string.");
            tokens.push({
                text: content.slice(start, i),
                start,
                end: i,
                kind: "string",
            });
            continue;
        }
        if (punct.has(c)) {
            i++;
            tokens.push({ text: c, start, end: i, kind: "punct" });
            continue;
        }
        while (i < content.length &&
            !/\s/.test(content[i]) &&
            !punct.has(content[i]) &&
            !["#", '"', "'"].includes(content[i]))
            i++;
        tokens.push({ text: content.slice(start, i), start, end: i, kind: "bare" });
    }
    return tokens;
}
function sections(content) {
    // Validate the entire document, including unrelated tables, before edits.
    try {
        parseToml(content);
    }
    catch (error) {
        throw new Error(`Invalid TOML; existing files will not be overwritten: ${String(error)}`);
    }
    const tokens = tokenize(content), result = [];
    let current;
    const stack = [];
    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];
        const atLineStart = !content
            .slice(content.lastIndexOf("\n", token.start - 1) + 1, token.start)
            .trim();
        if (!stack.length &&
            token.text === "[" &&
            token.kind === "punct" &&
            atLineStart) {
            let j = i + 1;
            while (j < tokens.length &&
                tokens[j].text !== "]" &&
                !/[\r\n]/.test(content.slice(token.end, tokens[j].start)))
                j++;
            if (tokens[j]?.text !== "]" ||
                /[\r\n]/.test(content.slice(token.end, tokens[j].start)))
                throw new Error("Unsupported or invalid TOML table header.");
            const arrayTable = tokens[i + 1]?.text === "[";
            if (arrayTable) {
                if (tokens[j + 1]?.text !== "]")
                    throw new Error("Invalid TOML array table.");
                j++;
            }
            const inner = content
                .slice(arrayTable ? tokens[i + 1].end : token.end, tokens[arrayTable ? j - 1 : j].start)
                .trim();
            if (current)
                current.end = token.start;
            const name = parseTableName(inner);
            current = {
                name: arrayTable ? `array:${name}` : name,
                start: token.start,
                end: content.length,
                tokens: [],
            };
            result.push(current);
            i = j;
            continue;
        }
        if (token.kind === "punct") {
            if (token.text === "[" || token.text === "{")
                stack.push(token.text);
            if (token.text === "]" || token.text === "}") {
                const expected = token.text === "]" ? "[" : "{";
                if (stack.pop() !== expected)
                    throw new Error("Unbalanced TOML delimiters.");
            }
        }
        if (current)
            current.tokens.push(token);
    }
    if (stack.length)
        throw new Error("Unterminated TOML array or inline table.");
    return result;
}
function parseTableName(text) {
    const parts = [];
    let rest = text;
    while (rest.trim()) {
        const match = /^\s*([A-Za-z0-9_-]+|"(?:\\.|[^"\\])*"|'[^']*')\s*(\.|$)/.exec(rest);
        if (!match)
            throw new Error("Unsupported or invalid TOML table name.");
        const raw = match[1];
        parts.push(raw.startsWith('"') || raw.startsWith("'")
            ? stringValue({ text: raw, start: 0, end: raw.length, kind: "string" })
            : raw);
        rest = rest.slice(match[0].length);
        if (match[2] === "." && !rest.trim())
            throw new Error("Incomplete TOML table name.");
    }
    if (!parts.length)
        throw new Error("Empty TOML table name.");
    return parts.every((part) => /^[A-Za-z0-9_-]+$/.test(part))
        ? parts.join(".")
        : JSON.stringify(parts);
}
function section(content, name) {
    const matches = sections(content).filter((s) => s.name === name);
    if (matches.length > 1)
        throw new Error(`Duplicate TOML table [${name}].`);
    return matches[0];
}
function hasTomlSection(content, name) {
    // Inline and dotted tables also belong to the user. Do not append a
    // conflicting explicit table merely because its header is absent.
    sections(content);
    let value = parseToml(content);
    for (const part of name.split(".")) {
        if (typeof value !== "object" ||
            value === null ||
            Array.isArray(value) ||
            !Object.prototype.hasOwnProperty.call(value, part))
            return false;
        value = value[part];
    }
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
function tomlSection(content, name) {
    const s = section(content, name);
    return s ? content.slice(s.start, s.end) : undefined;
}
function stringValue(token) {
    if (token.kind !== "string")
        throw new Error("Expected TOML string.");
    const c = token.text[0];
    if (token.text.startsWith(c.repeat(3)))
        throw new Error("Multiline strings in dependency fields are unsupported.");
    if (c === "'")
        return token.text.slice(1, -1);
    // TOML permits \UXXXXXXXX as well as JSON-compatible basic-string escapes.
    const raw = token.text.slice(1, -1);
    let value = "";
    for (let i = 0; i < raw.length; i++) {
        if (raw[i] !== "\\") {
            value += raw[i];
            continue;
        }
        const ch = raw[++i];
        const escapes = {
            b: "\b",
            t: "\t",
            n: "\n",
            f: "\f",
            r: "\r",
            '"': '"',
            "\\": "\\",
        };
        if (ch === "u" || ch === "U") {
            const n = ch === "u" ? 4 : 8, hex = raw.slice(i + 1, i + 1 + n);
            if (hex.length !== n || !/^[0-9a-f]+$/i.test(hex))
                throw new Error("Invalid TOML escape.");
            const cp = parseInt(hex, 16);
            if (cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff))
                throw new Error("Invalid Unicode escape.");
            value += String.fromCodePoint(cp);
            i += n;
        }
        else if (ch in escapes)
            value += escapes[ch];
        else
            throw new Error("Invalid TOML escape.");
    }
    return value;
}
function assignment(content, name, key) {
    const s = section(content, name);
    if (!s)
        return undefined;
    let depth = 0;
    let found;
    for (let i = 0; i < s.tokens.length; i++) {
        const t = s.tokens[i];
        if (!depth &&
            !content
                .slice(content.lastIndexOf("\n", t.start - 1) + 1, t.start)
                .trim() &&
            (t.kind === "bare"
                ? t.text
                : t.kind === "string" &&
                    !t.text.startsWith('"""') &&
                    !t.text.startsWith("'''")
                    ? stringValue(t)
                    : undefined) === key &&
            s.tokens[i + 1]?.text === "=") {
            if (found)
                throw new Error(`Duplicate TOML assignment: ${name}.${key}.`);
            found = s.tokens.slice(i + 2);
        }
        if (t.kind === "punct") {
            if (t.text === "[" || t.text === "{")
                depth++;
            if (t.text === "]" || t.text === "}")
                depth--;
        }
    }
    return found;
}
function readTomlStringFromSection(content, name, key) {
    const value = assignment(content, name, key)?.[0];
    return value?.kind === "string" ? stringValue(value) : undefined;
}
function hasTomlArrayInSection(content, name, key) {
    return assignment(content, name, key)?.[0]?.text === "[";
}
function inferPoetryPackageInclude(content) {
    const tokens = assignment(content, "tool.poetry", "packages");
    if (tokens?.[0]?.text !== "[")
        return undefined;
    let depth = 0;
    for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i];
        if (t.kind === "punct" && ["[", "{"].includes(t.text))
            depth++;
        if (t.kind === "punct" && ["]", "}"].includes(t.text))
            depth--;
        if (depth === 0)
            break;
        if (depth === 2 &&
            t.text === "include" &&
            tokens[i + 1]?.text === "=" &&
            tokens[i + 2]?.kind === "string")
            return stringValue(tokens[i + 2]);
    }
    return undefined;
}
function arrayInfo(content, name, key) {
    const tokens = assignment(content, name, key);
    if (!tokens || tokens[0]?.text !== "[")
        throw new Error(`Expected array ${name}.${key} in pyproject.toml.`);
    const strings = [];
    let i = 1, last, trailingComma = false;
    while (i < tokens.length) {
        const t = tokens[i];
        if (t.text === "]" && t.kind === "punct")
            return { open: tokens[0], close: t, last, trailingComma, strings };
        if (t.kind === "string") {
            strings.push(stringValue(t));
            last = t;
            i++;
        }
        else if (name === "dependency-groups" && t.text === "{") {
            // Preserve PEP 735 include-group tables. Reject unsupported structures.
            const group = tokens.slice(i, i + 5);
            if (group.length !== 5 ||
                group[1].text !== "include-group" ||
                group[2].text !== "=" ||
                group[3].kind !== "string" ||
                group[4].text !== "}")
                throw new Error("Unsupported dependency-group inline table.");
            last = group[4];
            i += 5;
        }
        else
            throw new Error(`Unsupported item in ${name}.${key}; no files changed.`);
        trailingComma = tokens[i]?.text === ",";
        if (trailingComma)
            i++;
        else if (tokens[i]?.text !== "]")
            throw new Error(`Missing comma in ${name}.${key}.`);
    }
    throw new Error("Unterminated TOML dependency array.");
}
function readTomlStringArray(content, name, key) {
    return arrayInfo(content, name, key).strings;
}
function dependencyName(requirement) {
    return /^\s*([A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?)(?=\s*(?:\[|[<>=!~@;(]|$))/
        .exec(requirement)?.[1]
        .toLowerCase()
        .replace(/[-_.]+/g, "-");
}
function mergeTomlStringArrayInSection(content, name, key, desiredValues) {
    const a = arrayInfo(content, name, key);
    const names = new Set(a.strings.map(dependencyName).filter(Boolean));
    const additions = [];
    for (const v of desiredValues) {
        const n = dependencyName(v);
        if (!n)
            throw new Error(`Invalid requested dependency: ${v}`);
        if (!names.has(n)) {
            names.add(n);
            additions.push(v);
        }
    }
    if (!additions.length)
        return content;
    const newline = content.includes("\r\n") ? "\r\n" : "\n";
    const insert = additions.map((v) => `  ${JSON.stringify(v)},`).join(newline);
    const multiline = content.slice(a.open.end, a.close.start).includes("\n");
    const pos = a.close.start;
    const comma = a.last && !a.trailingComma ? "," : "";
    const prefix = comma && a.last
        ? content.slice(0, a.last.end) + "," + content.slice(a.last.end, pos)
        : content.slice(0, pos);
    // Insert at closing bracket, retaining all original text incl. comments.
    const updated = prefix +
        (multiline && !prefix.endsWith("\n") ? newline : multiline ? "" : newline) +
        insert +
        newline +
        content.slice(pos);
    parseToml(updated);
    return updated;
}
function insertBeforeBuildSystem(content, block) {
    const marker = section(content, "build-system");
    const index = marker?.start ?? content.length;
    const nl = content.includes("\r\n") ? "\r\n" : "\n";
    const updated = content.slice(0, index) +
        nl +
        block.trim().replace(/\r?\n/g, nl) +
        nl +
        nl +
        content.slice(index);
    parseToml(updated);
    return updated;
}
// Hatchling requires explicit opt-in for the official PyTorch wheel references.
function ensureHatchDirectReferences(content) {
    const parsed = parseToml(content);
    if (parsed["build-system"]?.["build-backend"] !== "hatchling.build" ||
        !readTomlStringArray(content, "project", "dependencies").some((req) => req.includes(" @ ")))
        return content;
    const flag = parsed.tool?.hatch?.metadata?.["allow-direct-references"];
    if (flag === true)
        return content;
    if (flag !== undefined)
        throw new Error("Official wheel requirements need tool.hatch.metadata.allow-direct-references=true. The existing user setting was preserved; no files were changed.");
    const table = section(content, "tool.hatch.metadata");
    if (table) {
        const nl = content.includes("\r\n") ? "\r\n" : "\n";
        const updated = content.slice(0, table.end) +
            nl +
            "allow-direct-references = true" +
            nl +
            content.slice(table.end);
        parseToml(updated);
        return updated;
    }
    if (hasTomlSection(content, "tool.hatch.metadata"))
        throw new Error("Set allow-direct-references=true in the existing inline/dotted tool.hatch.metadata table before adding official wheel requirements.");
    return insertBeforeBuildSystem(content, "[tool.hatch.metadata]\nallow-direct-references = true");
}
//# sourceMappingURL=tomlDocument.js.map