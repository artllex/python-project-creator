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
const managerPolicy_1 = require("./managerPolicy");
const node_crypto_1 = require("node:crypto");
const vscode = __importStar(require("vscode"));
const workspaceFs_1 = require("./workspaceFs");
const entries = [
    { path: "pdm.lock", purpose: "Dokładne wersje zależności wybrane przez PDM.", location: "Root." },
    { path: "pdm.toml", purpose: "Lokalna konfiguracja PDM.", location: "Root." },
    { path: "pylock.toml", purpose: "Blokada wersji środowiska Hatch.", location: "Root." },
    { path: "environment.yml", purpose: "Deklaracja środowiska Conda: Python, kanały i zależności.", location: "Root." },
    { path: "environment", purpose: "Migawki zainstalowanych pakietów Conda i pip.", location: "Root." },
    { path: ".conda", purpose: "Lokalne środowisko Conda zawierające Pythona i pakiety; nie dodawaj do Git.", location: "Root." },
    { path: "uv.lock", purpose: "Dokładne wersje zależności wybrane przez uv. Pozwala odtworzyć środowisko; zapisuj w Git.", location: "Obok pyproject.toml." },
    { path: "src", purpose: "Kod źródłowy Twojej aplikacji lub biblioteki. Tutaj pracujesz na co dzień.", location: "Konwencja układu src; zmiana wymaga dostosowania konfiguracji pakietu." },
    { path: "tests", purpose: "Testy sprawdzające działanie kodu; pytest uruchamia je poleceniem poetry run pytest.", location: "Standardowa lokalizacja testów; można zmienić wraz z konfiguracją." },
    { path: "docs", purpose: "Dokumentacja i praktyczne przewodniki w docs/guides, dobrane do projektu i modułów.", location: "Dokumentacja jest zebrana w jednym katalogu, aby utrzymać porządek w root." },
    { path: ".venv", purpose: "Lokalny Python oraz zainstalowane biblioteki tego projektu. Nie edytuj ręcznie i nie dodawaj do Git.", location: "Możliwe jest środowisko poza projektem; kreator używa lokalnego .venv dla prostego wyboru interpretera." },
    { path: ".vscode", purpose: "Ustawienia interpretera i narzędzi dla VS Code oraz rekomendowane rozszerzenia.", location: "VS Code odczytuje ustawienia folderu z .vscode w root." },
    { path: ".git", purpose: "Historia i wewnętrzne dane Git. Ukryty katalog zarządzany przez Git; nie edytuj ręcznie.", location: "Standardowy katalog repozytorium. Git obsługuje również bardziej zaawansowane układy." },
    { path: ".gitignore", purpose: "Reguły pomijania środowiska, cache, plików tymczasowych i lokalnych sekretów przez Git.", location: "Tutaj reguły obejmują cały projekt. Git pozwala też na dodatkowe pliki w podkatalogach." },
    { path: ".python-project-creator.json", purpose: "Manifest kreatora: nazwa, szablon, profil, moduły i żądana oraz dokładna wersja Pythona. Umożliwia późniejsze dodawanie modułów.", location: "Lokalizacja przyjęta przez kreator, a nie wymóg Pythona. Nie przenoś ręcznie: polecenie Add Modules szuka go tutaj." },
    { path: ".python-version", purpose: "Dokładna wersja Pythona wybrana dla projektu, aby kolejne operacje zachowały tę samą wersję.", location: "Standardowy plik wersji rozpoznawany przez uv w katalogu projektu." },
    { path: "pyproject.toml", purpose: "Główna konfiguracja: nazwa projektu, wymagany Python, zależności, budowanie pakietu i ustawienia wybranych narzędzi.", location: "Pozostaje w root, skąd Poetry i inne narzędzia rozpoznają projekt." },
    { path: "poetry.lock", purpose: "Dokładne wersje rozstrzygniętych zależności, również pośrednich. Pozwala odtworzyć środowisko. Zarządzany przez Poetry; zapisuj w Git.", location: "Poetry przechowuje go obok pyproject.toml." },
    { path: "poetry.toml", purpose: "Lokalne ustawienia samego Poetry, m.in. tworzenie środowiska w .venv. Nie jest listą bibliotek.", location: "Poetry zapisuje ustawienia --local obok pyproject.toml." },
    { path: "README.md", purpose: "Strona startowa: opis projektu, uruchamianie, struktura i linki do przewodników.", location: "Root ułatwia znalezienie instrukcji po otwarciu projektu lub repozytorium." },
    { path: "notebooks", purpose: "Notatniki Jupyter do eksperymentów i analiz.", location: "Oddzielone od kodu aplikacji w src." },
    { path: "reports", purpose: "Raporty Quarto, w tym startowy reports/index.qmd.", location: "Treść raportów jest zebrana w jednym katalogu." },
    { path: "_quarto.yml", purpose: "Ustawienia projektu raportowego Quarto: pliki wejściowe, format i wykonywanie kodu.", location: "Konfiguracja Quarto dla całego projektu." },
    { path: ".pre-commit-config.yaml", purpose: "Kontrole wykonywane przez pre-commit przed commitem. Sam plik nie oznacza jeszcze zainstalowanego hooka.", location: "Domyślna nazwa i lokalizacja rozpoznawana przez pre-commit." },
];
const folderPurposes = {
    data: "Dane analityczne: raw — wejściowe, interim — pośrednie, processed — przetworzone.",
    models: "Zapisane modele i wyniki uczenia.",
};
function wrapText(text) {
    return text.split(" ").reduce((lines, word) => {
        const last = lines.length - 1;
        if (lines[last].length && lines[last].length + word.length + 1 > 78)
            lines.push(word);
        else
            lines[last] += (lines[last] ? " " : "") + word;
        return lines;
    }, [""]).join("\n");
}
async function renderProjectStructure(root, options) {
    const candidates = [...entries];
    const folders = new Set([...options.template.folders, ...options.modules.flatMap(module => module.folders)]
        .map(folder => folder.split("/")[0]));
    for (const folder of folders) {
        if (!candidates.some(entry => entry.path === folder))
            candidates.push({ path: folder,
                purpose: folderPurposes[folder] ?? "Katalog roboczy przewidziany przez wybrany szablon lub moduł.",
                location: "Zebrane w osobnym katalogu, aby nie mieszać tych plików z kodem i konfiguracją." });
    }
    const groups = new Map();
    const groupFor = (name) => {
        if (["src", "tests", "docs", "notebooks", "reports", "data", "models"].includes(name))
            return "Code and documentation";
        if ([".venv", ".conda", ".vscode"].includes(name))
            return "Environment and editor";
        if ([".git", ".gitignore"].includes(name))
            return "Version control";
        return "Project configuration";
    };
    for (const entry of candidates) {
        const uri = vscode.Uri.joinPath(root, entry.path);
        if (!(await (0, workspaceFs_1.uriExists)(uri)))
            continue;
        const info = await vscode.workspace.fs.stat(uri);
        const directory = (info.type & 2) !== 0 || // vscode.FileType.Directory, also compatible with adapters
            (typeof info.isDirectory === "function" &&
                info.isDirectory());
        const label = entry.path + (directory ? "/" : "");
        const line = `- [${label}](${label})\n— ${wrapText(entry.purpose.replaceAll("poetry run", (0, managerPolicy_1.runPrefix)(options.projectManager ?? "poetry")))}`;
        const group = groupFor(entry.path);
        groups.set(group, [...(groups.get(group) ?? []), line]);
    }
    const tools = options.modules.filter(module => ["ruff", "pytest", "mypy"].includes(module.id));
    const tooling = tools.length ? `\nKonfiguracja narzędzi ${tools.map(tool => tool.label).join(", ")} znajduje się w pyproject.toml;\nnie wymaga osobnego pliku konfiguracyjnego dla każdego narzędzia w root.\n` : "";
    const sections = ["Code and documentation", "Environment and editor", "Project configuration", "Version control"]
        .filter(group => groups.has(group)).map(group => `### ${group}\n\n${groups.get(group).join("\n\n")}`);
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
        const old = current.slice(legacy.index + legacy[0].length, end).replace(/\r\n/g, "\n");
        if (digest(old) !== legacy[1])
            return current;
        return current.slice(0, legacy.index) + body + current.slice(end + close.length);
    }
    if (previous) {
        // Normalize only for matching: preserve the rest of the user's document.
        const old = current.includes("\r\n") ? previous.replace(/\r?\n/g, "\r\n") : previous;
        const start = current.indexOf(old);
        if (start < 0 || current.indexOf(old, start + old.length) >= 0)
            return current;
        return current.slice(0, start) + body + current.slice(start + old.length);
    }
    if (current.includes("<!-- ppc:structure") || current.includes("## Struktura projektu") || current.includes("## Project structure"))
        return current;
    return current.trimEnd() + "\n\n" + body;
}
async function updateProjectStructure(root, options) {
    const uri = vscode.Uri.joinPath(root, "README.md");
    const stateDirectory = vscode.Uri.joinPath(root, ".vscode");
    const stateUri = vscode.Uri.joinPath(stateDirectory, ".python-project-creator-readme.json");
    const current = await (0, workspaceFs_1.uriExists)(uri) ? await (0, workspaceFs_1.readText)(uri) : `# ${options.projectName}\n`;
    let previous;
    if (await (0, workspaceFs_1.uriExists)(stateUri)) {
        const state = JSON.parse(await (0, workspaceFs_1.readText)(stateUri));
        if (typeof state !== "object" || state === null ||
            state.schemaVersion !== 1 ||
            typeof state.body !== "string") {
            throw new Error("Invalid README generation state; README was not changed.");
        }
        previous = state.body;
    }
    const body = await renderProjectStructure(root, options);
    const updated = mergeStructureReadme(current, body, previous);
    if (updated !== current)
        await (0, workspaceFs_1.writeText)(uri, updated);
    if (updated !== current || (!previous && updated.includes(body))) {
        await vscode.workspace.fs.createDirectory(stateDirectory);
        await (0, workspaceFs_1.writeText)(stateUri, JSON.stringify({ schemaVersion: 1, body }, null, 2) + "\n");
    }
}
//# sourceMappingURL=projectStructure.js.map