"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tomlSection = tomlSection;
exports.readTomlStringFromSection = readTomlStringFromSection;
exports.hasTomlArrayInSection = hasTomlArrayInSection;
exports.inferPoetryPackageInclude = inferPoetryPackageInclude;
exports.mergeTomlStringArrayInSection = mergeTomlStringArrayInSection;
exports.insertBeforeBuildSystem = insertBeforeBuildSystem;
function tomlSection(content, section) {
    const header = `[${section}]`;
    const start = content.indexOf(header);
    if (start < 0) {
        return undefined;
    }
    const bodyStart = start + header.length;
    const next = content.indexOf("\n[", bodyStart);
    return content.slice(bodyStart, next >= 0 ? next : content.length);
}
function readTomlStringFromSection(content, section, key) {
    const body = tomlSection(content, section);
    if (body === undefined) {
        return undefined;
    }
    const pattern = new RegExp(`^\\s*${escapeRegex(key)}\\s*=\\s*"([^"]*)"`, "m");
    return pattern.exec(body)?.[1];
}
function hasTomlArrayInSection(content, section, key) {
    const body = tomlSection(content, section);
    if (body === undefined) {
        return false;
    }
    return new RegExp(`^\\s*${escapeRegex(key)}\\s*=\\s*\\[`, "m").test(body);
}
function inferPoetryPackageInclude(content) {
    const body = tomlSection(content, "tool.poetry");
    return body?.match(/\binclude\s*=\s*"([^"]+)"/)?.[1];
}
function mergeTomlStringArrayInSection(content, section, key, desiredValues) {
    const sectionStart = content.indexOf(`[${section}]`);
    if (sectionStart < 0) {
        throw new Error(`pyproject.toml does not contain [${section}].`);
    }
    const nextSection = content.indexOf("\n[", sectionStart + section.length + 2);
    const sectionEnd = nextSection >= 0 ? nextSection : content.length;
    const sectionText = content.slice(sectionStart, sectionEnd);
    const assignmentPattern = new RegExp(`^${escapeRegex(key)}\\s*=\\s*\\[`, "m");
    const assignment = assignmentPattern.exec(sectionText);
    if (!assignment) {
        throw new Error(`pyproject.toml does not contain '${key}' in [${section}].`);
    }
    const openingOffset = assignment.index + assignment[0].lastIndexOf("[");
    const openingIndex = sectionStart + openingOffset;
    const closingIndex = findTomlArrayEnd(content, openingIndex);
    const existing = parseTomlStringArray(content.slice(openingIndex + 1, closingIndex));
    const merged = [...new Set([...existing, ...desiredValues])];
    return (content.slice(0, openingIndex) +
        renderTomlArray(merged) +
        content.slice(closingIndex + 1));
}
function insertBeforeBuildSystem(content, block) {
    const marker = "[build-system]";
    const index = content.indexOf(marker);
    if (index < 0) {
        return `${content.trimEnd()}\n\n${block.trim()}\n`;
    }
    return (`${content.slice(0, index).trimEnd()}\n\n${block.trim()}\n\n` +
        content.slice(index));
}
function findTomlArrayEnd(content, openingIndex) {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let index = openingIndex; index < content.length; index += 1) {
        const character = content[index];
        if (inString) {
            if (escaped) {
                escaped = false;
            }
            else if (character === "\\") {
                escaped = true;
            }
            else if (character === '"') {
                inString = false;
            }
            continue;
        }
        if (character === '"') {
            inString = true;
        }
        else if (character === "[") {
            depth += 1;
        }
        else if (character === "]") {
            depth -= 1;
            if (depth === 0) {
                return index;
            }
        }
    }
    throw new Error("Unterminated TOML array in pyproject.toml.");
}
function parseTomlStringArray(body) {
    const values = [];
    const pattern = /"((?:\\.|[^"\\])*)"/g;
    let match;
    while ((match = pattern.exec(body))) {
        values.push(match[1].replace(/\\"/g, '"').replace(/\\\\/g, "\\"));
    }
    return values;
}
function renderTomlArray(values) {
    if (values.length === 0) {
        return "[]";
    }
    const body = values
        .map((value) => `  "${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}",`)
        .join("\n");
    return `[\n${body}\n]`;
}
function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
//# sourceMappingURL=tomlDocument.js.map