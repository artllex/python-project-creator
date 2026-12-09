"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.fenceLanguage = fenceLanguage;
exports.codeFences = codeFences;
exports.restoreFenceBodies = restoreFenceBodies;
exports.formatCellOptions = formatCellOptions;
exports.formatCodeFences = formatCodeFences;
const yaml_1 = require("yaml");
const markdown_it_1 = __importDefault(require("markdown-it"));
const markdown = new markdown_it_1.default("commonmark", { html: true });
const aliases = {
    py: "python",
    python: "python",
    r: "r",
    julia: "julia",
    jl: "julia",
    sql: "sql",
    js: "javascript",
    javascript: "javascript",
    ts: "typescript",
    typescript: "typescript",
    jsx: "jsx",
    tsx: "tsx",
    json: "json",
    jsonc: "jsonc",
    yaml: "yaml",
    yml: "yaml",
    html: "html",
    css: "css",
    scss: "scss",
};
function fenceLanguage(info) {
    const name = (/^\{\s*\.?([\w+-]+)/.exec(info.trim()) ??
        /^([\w+-]+)/.exec(info.trim()))?.[1];
    return name ? aliases[name.toLowerCase()] : undefined;
}
// Positions come from a CommonMark parser, not a regular-expression fence search.
// Container prefixes are restored only when their mapping is unambiguous.
function codeFences(source) {
    const lines = source.split(/\r?\n/);
    const offsets = [0];
    for (const match of source.matchAll(/\r?\n/g))
        offsets.push(match.index + match[0].length);
    let parseSource = source;
    if (["---", "+++"].includes(lines[0])) {
        const last = lines.findIndex((line, i) => i > 0 && (line === lines[0] || (lines[0] === "---" && line === "...")));
        if (last < 0)
            return [];
        parseSource = "\n".repeat(last + 1) + lines.slice(last + 1).join("\n");
    }
    const result = [];
    for (const token of markdown.parse(parseSource, {})) {
        if (token.type !== "fence" || !token.map)
            continue;
        const [first, after] = token.map;
        const closing = lines[after - 1] ?? "";
        const escaped = token.markup[0] === "`" ? "`" : "~";
        if (!new RegExp(escaped + "{" + token.markup.length + ",}\\s*$").test(closing) ||
            after - first < 2)
            continue;
        const body = token.content.replace(/\n$/, "").split("\n");
        const original = lines.slice(first + 1, after - 1);
        if (!original.length || body.length !== original.length)
            continue;
        const sample = body.findIndex((line) => line.length > 0);
        const index = sample < 0 ? 0 : sample;
        if (!original[index].endsWith(body[index]))
            continue;
        const prefix = original[index].slice(0, original[index].length - body[index].length);
        // A marker at the end of a code/comment line is not a closing fence.
        if (!closing.startsWith(prefix) ||
            !new RegExp("^ {0,3}" + escaped + "{" + token.markup.length + ",}[ \\t]*$").test(closing.slice(prefix.length)))
            continue;
        if (!original.every((line, i) => line === prefix + body[i] ||
            (!body[i] && line.trimEnd() === prefix.trimEnd())))
            continue;
        const code = body.join("\n") + "\n";
        // Quarto cell options are configuration, not formatter input.
        const options = /^(?:(?:#\|[^\n]*|[ \t]*)\n)*/.exec(code)?.[0] ?? "";
        result.push({
            language: fenceLanguage(token.info),
            start: offsets[first + 1],
            end: offsets[after - 1],
            code: code.slice(options.length),
            options,
            prefix,
            marker: token.markup,
            openingStart: offsets[first],
            closingEnd: offsets[after - 1] + closing.length,
            openingPrefix: lines[first].slice(0, lines[first].indexOf(token.markup)),
            closingPrefix: closing.slice(0, closing.indexOf(token.markup[0])),
            openingFence: lines[first].slice(lines[first].indexOf(token.markup)),
            closingFence: closing.slice(closing.indexOf(token.markup[0])),
        });
    }
    return result;
}
// A document formatter may trim whitespace even in unsupported fenced code.
// Restore the original fences/bodies using its new container indentation before
// invoking any language formatter. If mapping changed, retain the original layout.
function restoreFenceBodies(original, layout) {
    const before = codeFences(original), after = codeFences(layout);
    if (before.length !== after.length ||
        before.some((fence, i) => fence.language !== after[i].language))
        return original;
    const eol = original.includes("\r\n") ? "\r\n" : "\n";
    for (let i = after.length - 1; i >= 0; i--) {
        const old = before[i], current = after[i];
        const body = (old.options + old.code)
            .replace(/\n$/, "")
            .split("\n")
            .map((line) => current.prefix + line)
            .join(eol);
        layout =
            layout.slice(0, current.openingStart) +
                current.openingPrefix +
                old.openingFence +
                eol +
                body +
                eol +
                current.closingPrefix +
                old.closingFence +
                layout.slice(current.closingEnd);
    }
    return layout;
}
function formatCellOptions(options) {
    if (!options.trim())
        return options;
    const lines = options.split("\n");
    const yaml = lines
        .map((line) => line.startsWith("#|") ? line.slice(2).replace(/^ /, "") : line)
        .join("\n");
    const document = (0, yaml_1.parseDocument)(yaml);
    if (document.errors.length || !(0, yaml_1.isMap)(document.contents))
        return options;
    const rendered = document.toString({ indent: 2, lineWidth: 0 });
    const check = (0, yaml_1.parseDocument)(rendered);
    if (check.errors.length ||
        JSON.stringify(check.toJS()) !== JSON.stringify(document.toJS()))
        return options;
    const trailing = /\n\n$/.test(options) ? "\n" : "";
    return (rendered
        .replace(/\n$/, "")
        .split("\n")
        .map((line) => "#|" + (line ? " " + line : ""))
        .join("\n") +
        "\n" +
        trailing);
}
async function formatCodeFences(source, format, cancelled = () => false, report = () => { }) {
    const eol = source.includes("\r\n") ? "\r\n" : "\n";
    const edits = [];
    const fences = codeFences(source);
    if (fences.length > 64) {
        report("More than 64 code blocks: formatting skipped.");
        return source;
    }
    const processFence = async (fence) => {
        if (cancelled())
            return;
        try {
            const formatted = fence.language && fence.code.trim()
                ? await format(fence.language, fence.code)
                : undefined;
            if (formatted !== undefined && fence.code.trim() && !formatted.trim())
                throw new Error("Formatter returned empty content");
            const formattedOptions = formatCellOptions(fence.options);
            if (formatted === undefined && formattedOptions === fence.options)
                return;
            const normalized = (formatted ?? fence.code).replace(/\r\n/g, "\n");
            // Formatting must not introduce a premature closing fence.
            const marker = fence.marker[0];
            if (new RegExp("^ {0,3}" + marker + "{" + fence.marker.length + ",}\\s*$", "m").test(normalized))
                throw new Error("Formatter output conflicts with the fence delimiter");
            const content = (formattedOptions +
                (formatted === undefined
                    ? normalized
                    : normalized.replace(/\n*$/, "\n"))).replace(/\n$/, "");
            edits.push({
                start: fence.start,
                end: fence.end,
                text: content
                    .split("\n")
                    .map((line) => fence.prefix + line)
                    .join(eol) + eol,
            });
        }
        catch (error) {
            report(`${fence.language} block preserved: ${String(error)}`);
        }
    };
    let next = 0;
    const worker = async () => {
        while (next < fences.length && !cancelled())
            await processFence(fences[next++]);
    };
    await Promise.all(Array.from({ length: Math.min(3, fences.length) }, worker));
    if (cancelled())
        return source;
    for (const edit of edits.sort((a, b) => b.start - a.start))
        source = source.slice(0, edit.start) + edit.text + source.slice(edit.end);
    return source;
}
//# sourceMappingURL=embeddedCode.js.map