const test = require("node:test");
const assert = require("node:assert/strict");
const {
  codeFences,
  fenceLanguage,
  formatCodeFences,
  restoreFenceBodies,
} = require("../out/embeddedCode");
const fence = "```";
const run = (
  text,
  format = async (_language, code) =>
    code.replace(/print\(42 +\)/g, "print(42)"),
  cancelled,
  report,
) => formatCodeFences(text, format, cancelled, report);

test("CommonMark positions preserve quote/list containers, CRLF and longer fences", async () => {
  for (const [prefix, opening] of [
    ["", ""],
    ["> ", "> "],
    ["> > ", "> > "],
    ["  ", "- "],
  ]) {
    for (const marker of [fence, "````", "~~~~"]) {
      const input = `${opening}${marker}python\r\n${prefix}print(42    )\r\n${prefix}${marker}\r\n`;
      const result = await run(input);
      assert.equal(result, input.replace("print(42    )", "print(42)"));
      assert.equal(await run(result), result);
    }
  }
});

test("Quarto attributes and options are preserved and excluded from formatter input", async () => {
  const source = `---\ntitle: Test\n---\n\n${fence}{python label="demo"}\n#| echo: false\n#| fig-cap: My figure\n\nprint(42    )\n${fence}\n`;
  let seen;
  const actual = await run(source, async (language, code) => {
    seen = { language, code };
    return "print(42)\n";
  });
  assert.deepEqual(seen, { language: "python", code: "print(42    )\n" });
  assert.equal(actual, source.replace("print(42    )", "print(42)"));
  assert.equal(fenceLanguage("{.python #example}"), "python");
  for (const alias of ["py", "Python", "python"])
    assert.equal(fenceLanguage(alias), "python");
  for (const [alias, lang] of [
    ["R", "r"],
    ["jl", "julia"],
    ["yml", "yaml"],
    ["js", "javascript"],
  ])
    assert.equal(fenceLanguage(alias), lang);
});

test("raw HTML, frontmatter, unclosed fences and unknown languages are untouched", async () => {
  const inputs = [
    `${fence}python\nprint(42    )\n`,
    `${fence}bash\nprint(42    )\n${fence}\n`,
    `<script>\n${fence}python\nprint(42    )\n${fence}\n</script>\n`,
    `---\n${fence}python\nprint(42    )\n${fence}\n---\n`,
  ];
  for (const input of inputs) assert.equal(await run(input), input);
});

test("invalid block does not prevent later valid block from formatting", async () => {
  const input = `${fence}python\nif:\n${fence}\n\n${fence}python\nprint(42    )\n${fence}\n`;
  const errors = [];
  const actual = await run(
    input,
    async (_lang, code) => {
      if (code.includes("if:")) throw Error("syntax");
      return "print(42)\n";
    },
    undefined,
    (e) => errors.push(e),
  );
  assert.equal(actual, input.replace("print(42    )", "print(42)"));
  assert.equal(errors.length, 1);
});

test("cancellation discards all partial edits and unsafe formatter results preserve source", async () => {
  const input = `${fence}python\nprint(42    )\n${fence}\n`;
  let cancelled = false;
  assert.equal(
    await run(
      input,
      async () => {
        cancelled = true;
        return "print(42)\n";
      },
      () => cancelled,
    ),
    input,
  );
  for (const value of ["", fence + "\n", undefined])
    assert.equal(await run(input, async () => value), input);
  assert.equal(codeFences(input.repeat(65)).length, 65);
  assert.equal(await run(input.repeat(65)), input.repeat(65));
});

test("document layout formatting cannot trim unsupported or invalid code or replace fences", async () => {
  const prettier = require("prettier");
  const source =
    "# Title\n\n~~~~unknown  \n KEEP    ME \n\n~~~~\n\n> ```python\n> if:  \n> ```\n";
  const layout = await prettier.format(source, {
    parser: "markdown",
    embeddedLanguageFormatting: "off",
  });
  const restored = restoreFenceBodies(source, layout);
  assert.ok(restored.includes("~~~~unknown  \n KEEP    ME \n\n~~~~"));
  assert.ok(restored.includes("> if:  \n"));
  const unclosed = "```python\nprint(42    )\n";
  assert.equal(
    restoreFenceBodies(
      unclosed,
      await prettier.format(unclosed, { parser: "markdown" }),
    ),
    unclosed,
  );
});

test("unclosed code ending in a marker inside a comment is never truncated", async () => {
  const source = "```python\nprint(42    )\n# ```\n";
  assert.equal(await run(source), source);
});

test("parallel formatters finish out of order without moving edits or exceeding concurrency", async () => {
  const source = Array.from(
    { length: 7 },
    (_, i) => "```python\nvalue=" + i + "\n```\n",
  ).join("\n");
  let running = 0,
    peak = 0;
  const result = await formatCodeFences(source, async (_language, code) => {
    running++;
    peak = Math.max(peak, running);
    await new Promise((resolve) =>
      setTimeout(resolve, code.includes("=0") ? 25 : 1),
    );
    running--;
    return code.replace("=", " = ");
  });
  assert.equal(result, source.replaceAll("value=", "value = "));
  assert.equal(peak, 3);
});

test("Quarto option YAML spacing is normalized without changing nested or literal values", async () => {
  const { formatCellOptions } = require("../out/embeddedCode");
  assert.equal(
    formatCellOptions("#| echo              :    false\n"),
    "#| echo: false\n",
  );
  const input =
    "#| fig-cap: |\n#|   text  with  spaces\n#| nested:\n#|   enabled:    true\n";
  const result = formatCellOptions(input);
  assert.ok(result.includes("text  with  spaces"));
  assert.ok(result.includes("#|   enabled: true"));
  assert.equal(formatCellOptions(result), result);
  assert.equal(formatCellOptions("#| echo: [broken\n"), "#| echo: [broken\n");
});

test("Quarto executable SQL and Julia fences use their language adapters", async () => {
  const source = "```{sql}\nselect 1\n```\n\n```{julia}\nx=[1,2]\n```\n";
  const languages = [];
  const result = await formatCodeFences(source, async (language, code) => {
    languages.push(language);
    return code;
  });
  assert.deepEqual(languages.sort(), ["julia", "sql"]);
  assert.equal(result, source);
});
