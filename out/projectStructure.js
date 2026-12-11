"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderProjectStructure = renderProjectStructure;
exports.mergeStructureReadme = mergeStructureReadme;
exports.updateProjectStructure = updateProjectStructure;
const node_crypto_1 = require("node:crypto");
const vscode = __importStar(require("vscode"));
const filePlan_1 = require("./filePlan");
const entries = [
    {
        path: "examples",
        purpose: "Kr�tkie, opcjonalne przyk�ady szablon�w. Uruchamiaj je �wiadomie; nie s� pe�n� aplikacj�.",
    },
    {
        path: "databricks.yml",
        purpose: "Konfiguracja projektu Databricks: nazwa bundle, cel dev i reguły synchronizacji.",
    },
    {
        path: ".github",
        purpose: "Konfiguracja GitHub i automatycznych kontroli projektu (GitHub Actions).",
    },
    {
        path: ".env.example",
        purpose: "Przykładowa konfiguracja zmiennych środowiska. Rzeczywiste hasła i tokeny przechowuj poza Git.",
    },
    {
        path: "pdm.lock",
        purpose: "Dokładne wersje zależności wybrane przez PDM.",
    },
    { path: "pdm.toml", purpose: "Lokalna konfiguracja PDM." },
    { path: "pylock.toml", purpose: "Blokada wersji środowiska Hatch." },
    {
        path: "environment.yml",
        purpose: "Deklaracja środowiska Conda: Python, kanały i zależności.",
    },
    {
        path: "environment",
        purpose: "Migawki zainstalowanych pakietów Conda i pip.",
    },
    {
        path: ".conda",
        purpose: "Lokalne środowisko Conda zawierające Pythona i pakiety; nie dodawaj do Git.",
    },
    {
        path: "uv.lock",
        purpose: "Dokładne wersje zależności wybrane przez uv. Pozwala odtworzyć środowisko; zapisuj w Git.",
    },
    {
        path: "src",
        purpose: "Kod źródłowy Twojej aplikacji lub biblioteki. Tutaj pracujesz na co dzień.",
    },
    {
        path: "tests",
        purpose: "Testy sprawdzające działanie kodu.",
    },
    {
        path: "docs",
        purpose: "Dokumentacja i praktyczne przewodniki w docs/guides, dobrane do projektu i modułów.",
    },
    {
        path: ".venv",
        purpose: "Lokalny Python oraz zainstalowane biblioteki tego projektu. Nie edytuj ręcznie i nie dodawaj do Git.",
    },
    {
        path: ".vscode",
        purpose: "Ustawienia interpretera i narzędzi dla VS Code oraz rekomendowane rozszerzenia.",
    },
    {
        path: ".git",
        purpose: "Historia i wewnętrzne dane Git. Ukryty katalog zarządzany przez Git; nie edytuj ręcznie.",
    },
    {
        path: ".gitignore",
        purpose: "Reguły pomijania środowiska, cache, plików tymczasowych i lokalnych sekretów przez Git.",
    },
    {
        path: ".python-project-creator.json",
        purpose: "Manifest kreatora: nazwa, szablon, profil, moduły i żądana oraz dokładna wersja Pythona. Umożliwia późniejsze dodawanie modułów.",
    },
    {
        path: ".python-version",
        purpose: "Dokładna wersja Pythona wybrana dla projektu, aby kolejne operacje zachowały tę samą wersję.",
    },
    {
        path: "pyproject.toml",
        purpose: "Główna konfiguracja: nazwa projektu, wymagany Python, zależności, budowanie pakietu i ustawienia wybranych narzędzi.",
    },
    {
        path: "poetry.lock",
        purpose: "Dokładne wersje rozstrzygniętych zależności, również pośrednich. Pozwala odtworzyć środowisko. Zarządzany przez Poetry; zapisuj w Git.",
    },
    {
        path: "poetry.toml",
        purpose: "Lokalne ustawienia samego Poetry, m.in. tworzenie środowiska w .venv. Nie jest listą bibliotek.",
    },
    {
        path: "README.md",
        purpose: "Strona startowa: opis projektu, uruchamianie, struktura i linki do przewodników.",
    },
    {
        path: "notebooks",
        purpose: "Notatniki Jupyter do eksperymentów i analiz.",
    },
    {
        path: "reports",
        purpose: "Raporty Quarto, w tym startowy reports/index.qmd.",
    },
    {
        path: "_quarto.yml",
        purpose: "Ustawienia projektu raportowego Quarto: pliki wejściowe, format i wykonywanie kodu.",
    },
    {
        path: ".pre-commit-config.yaml",
        purpose: "Kontrole wykonywane przez pre-commit przed commitem. Sam plik nie oznacza jeszcze zainstalowanego hooka.",
    },
];
const folderPurposes = {
    data: "Dane analityczne: raw — wejściowe, interim — pośrednie, processed — przetworzone.",
    models: "Zapisane modele i wyniki uczenia.",
};
function wrapText(text) {
    return text
        .split(" ")
        .reduce((lines, word) => {
        const last = lines.length - 1;
        if (lines[last].length && lines[last].length + word.length + 1 > 78)
            lines.push(word);
        else
            lines[last] += (lines[last] ? " " : "") + word;
        return lines;
    }, [""])
        .join("\n");
}
async function renderProjectStructure(root, options, io = filePlan_1.workspaceAccess) {
    const candidates = [...entries];
    const folders = new Set([
        ...options.template.folders,
        ...options.modules.flatMap((module) => module.folders),
    ].map((folder) => folder.split("/")[0]));
    for (const folder of folders) {
        if (!candidates.some((entry) => entry.path === folder))
            candidates.push({
                path: folder,
                purpose: folderPurposes[folder] ??
                    "Katalog roboczy przewidziany przez wybrany szablon lub moduł.",
            });
    }
    const groups = new Map();
    const groupFor = (name) => {
        if ([
            "src",
            "tests",
            "docs",
            "notebooks",
            "reports",
            "data",
            "models",
        ].includes(name))
            return "Code and documentation";
        if ([".venv", ".conda", ".vscode"].includes(name))
            return "Environment and editor";
        if ([".git", ".gitignore"].includes(name))
            return "Version control";
        return "Project configuration";
    };
    for (const entry of candidates) {
        const uri = vscode.Uri.joinPath(root, entry.path);
        const info = await io.stat(uri);
        if (!info)
            continue;
        const directory = (info.type & 2) !== 0 || // vscode.FileType.Directory, also compatible with adapters
            (typeof info
                .isDirectory === "function" &&
                info.isDirectory());
        const label = entry.path + (directory ? "/" : "");
        const line = `- [${label}](${label})\n— ${wrapText(entry.purpose)}`;
        const group = groupFor(entry.path);
        groups.set(group, [...(groups.get(group) ?? []), line]);
    }
    const tools = options.modules.filter((module) => ["ruff", "pytest", "mypy"].includes(module.id));
    const tooling = tools.length
        ? `\nKonfiguracja narzędzi ${tools.map((tool) => tool.label).join(", ")} znajduje się w pyproject.toml;\nnie wymaga osobnego pliku konfiguracyjnego dla każdego narzędzia w root.\n`
        : "";
    const sections = [
        "Code and documentation",
        "Environment and editor",
        "Project configuration",
        "Version control",
    ]
        .filter((group) => groups.has(group))
        .map((group) => `### ${group}\n\n${groups.get(group).join("\n\n")}`);
    return `## Project structure\n\n${sections.join("\n\n")}\n${tooling}\n`;
}
const close = "<!-- /ppc:structure -->";
const digest = (body) => (0, node_crypto_1.createHash)("sha256").update(body).digest("hex");
function mergeStructureReadme(current, body, previous) {
    // Migrate old generated comments only when their original content is intact.
    const legacy = /<!-- ppc:structure sha256=([a-f0-9]{64}) -->\r?\n/.exec(current);
    if (legacy) {
        const end = current.indexOf(close, legacy.index + legacy[0].length);
        if (end < 0)
            return current;
        const old = current
            .slice(legacy.index + legacy[0].length, end)
            .replace(/\r\n/g, "\n");
        if (digest(old) !== legacy[1])
            return current;
        return (current.slice(0, legacy.index) + body + current.slice(end + close.length));
    }
    if (previous) {
        // Normalize only for matching: preserve the rest of the user's document.
        const old = current.includes("\r\n")
            ? previous.replace(/\r?\n/g, "\r\n")
            : previous;
        const start = current.indexOf(old);
        if (start < 0 || current.indexOf(old, start + old.length) >= 0)
            return current;
        return current.slice(0, start) + body + current.slice(start + old.length);
    }
    if (current.includes("<!-- ppc:structure") ||
        current.includes("## Struktura projektu") ||
        current.includes("## Project structure"))
        return current;
    return current.trimEnd() + "\n\n" + body;
}
async function updateProjectStructure(root, options, io = filePlan_1.workspaceAccess) {
    const uri = vscode.Uri.joinPath(root, "README.md");
    const stateDirectory = vscode.Uri.joinPath(root, ".vscode");
    const stateUri = vscode.Uri.joinPath(stateDirectory, ".python-project-creator-readme.json");
    const current = (await io.uriExists(uri))
        ? await io.readText(uri)
        : `# ${options.projectName}\n`;
    let previous;
    if (await io.uriExists(stateUri)) {
        const state = JSON.parse(await io.readText(stateUri));
        if (typeof state !== "object" ||
            state === null ||
            state.schemaVersion !== 1 ||
            typeof state.body !== "string") {
            throw new Error("Invalid README generation state; README was not changed.");
        }
        previous = state.body;
    }
    const body = await renderProjectStructure(root, options, io);
    const updated = mergeStructureReadme(current, body, previous);
    if (updated !== current)
        await io.writeText(uri, updated);
    if (updated !== current || (!previous && updated.includes(body))) {
        await io.createDirectory(stateDirectory);
        await io.writeText(stateUri, JSON.stringify({ schemaVersion: 1, body }, null, 2) + "\n");
    }
}
//# sourceMappingURL=projectStructure.js.map