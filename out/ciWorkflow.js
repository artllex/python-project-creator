"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderCi = renderCi;
const yaml_1 = require("yaml");
const managerPolicy_1 = require("./managerPolicy");
function renderCi(options, python) {
    if (!/^3\.\d+\.\d+$/.test(python))
        throw new Error("CI requires an exact Python pin.");
    const manager = options.projectManager ?? "poetry", run = (0, managerPolicy_1.runPrefix)(manager);
    const selected = new Set(options.modules.map((m) => m.id));
    const steps = [
        { uses: "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1" },
    ];
    if (manager !== "conda")
        steps.push({ uses: "astral-sh/setup-uv@36300bab3f61b84e19f32b6bd26b7897f3c7e951" }, { name: "Install pinned Python", run: `uv python install ${python}` });
    const commands = {
        uv: `uv sync --locked --all-groups --python ${python}`,
        poetry: `uv tool install poetry\npoetry config virtualenvs.in-project true --local\npoetry env use "$(uv python find ${python})"\npoetry check --lock\npoetry sync`,
        pdm: `uv tool install pdm\npdm config --local venv.in_project true\npdm use --no-version-file "$(uv python find ${python})"\npdm lock --check\npdm sync -G :all`,
        hatch: `uv tool install 'hatch>=1.18.2'\nexport HATCH_PYTHON="$(uv python find ${python})"\ntest -f pylock.toml\nhatch dep sync\nhatch run python -m pip install --no-deps --editable .`,
        conda: `conda env create --prefix .conda --file environment.yml\nconda run --no-capture-output --prefix .conda python -m pip install --no-deps --editable .`,
    };
    if (manager === "conda")
        steps.push({
            uses: "conda-incubator/setup-miniconda@fc2d68f6413eb2d87b895e92f8584b5b94a10167",
            with: { "miniforge-version": "latest", "auto-activate-base": false },
        });
    if (selected.has("pyspark-local"))
        steps.push({
            uses: "actions/setup-java@cf277c60eb25467037889841efdb72551f06f6c3",
            with: { distribution: "temurin", "java-version": "17" },
        });
    steps.push({ name: "Install locked dependencies", run: commands[manager] });
    if (selected.has("ruff"))
        steps.push({ name: "Ruff lint", run: `${run} ruff check .` }, { name: "Ruff format", run: `${run} ruff format --check .` });
    if (selected.has("pytest"))
        steps.push({ name: "Tests", run: `${run} pytest` });
    if (selected.has("mypy"))
        steps.push({
            name: "Type checks",
            run: `${run} mypy src/${options.packageName}`,
        });
    if (options.template.id === "package")
        steps.push({ name: "Build package", run: `${run} python -m build` }, {
            name: "Check distributions",
            run: `${run} python -m twine check dist/*`,
        });
    steps.push({ name: "Check Python", run: `${run} python --version` });
    return (0, yaml_1.stringify)({
        name: "CI",
        on: { push: {}, pull_request: {} },
        permissions: { contents: "read" },
        jobs: {
            checks: {
                "runs-on": "ubuntu-latest",
                "timeout-minutes": 30,
                defaults: { run: { shell: "bash -el {0}" } },
                steps,
            },
        },
    });
}
//# sourceMappingURL=ciWorkflow.js.map