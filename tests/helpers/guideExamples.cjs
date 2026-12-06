const fs = require("node:fs/promises");
const path = require("node:path");
module.exports = async function checkGuideExamples(base, runPython) {
  for (const [guide, blockIndex] of [
    ["http-client", 1],
    ["smtp-email", 0],
  ]) {
    const text = await fs.readFile(
      path.join(base, `docs/guides/capabilities/${guide}.md`),
      "utf8",
    );
    const blocks = [...text.matchAll(/```python\r?\n([\s\S]*?)```/g)];
    if (!blocks[blockIndex])
      throw Error("Missing executable guide example: " + guide);
    const name = "guide_" + guide.replaceAll("-", "_") + ".py";
    const destination = path.join(base, name);
    try {
      await fs.writeFile(destination, blocks[blockIndex][1]);
      await runPython(["python", name]);
    } finally {
      await fs.rm(destination, { force: true });
    }
  }
};
