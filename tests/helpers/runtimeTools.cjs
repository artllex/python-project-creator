const path = require("node:path");
module.exports = function runtimeTools(root, distro) {
  const tools = Object.fromEntries(
    ["pdm", "hatch"].map((id) => [
      `windows.${id}`,
      path.join(root, ".runtime-tests/manager-tools/Scripts", id + ".exe"),
    ]),
  );
  tools["windows.conda"] = path.join(
    root,
    ".runtime-tests/miniforge/Scripts/conda.exe",
  );
  if (distro)
    for (const [id, executable] of Object.entries({
      uv: "/var/tmp/ppc-validation/bin/uv",
      poetry: "poetry",
      pdm: "/var/tmp/ppc-validation/tools/bin/pdm",
      hatch: "/var/tmp/ppc-validation/tools/bin/hatch",
      conda: "/var/tmp/ppc-validation/miniforge/bin/conda",
    }))
      tools[`wsl.${distro}.${id}`] = executable;
  return Object.assign(tools, JSON.parse(process.env.PPC_TOOL_PATHS || "{}"));
};
