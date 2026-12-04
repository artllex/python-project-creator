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
const workspaceFs_1 = require("./workspaceFs");
const entries = [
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
    const rows = [];
    const groups = new Map();
    const groupFor = (name) => {
        if (["src", "tests", "docs", "notebooks", "reports", "data", "models"].includes(name))
            return "Kod i dokumentacja";
        if ([".venv", ".vscode"].includes(name))
            return "Środowisko i edytor";
        if ([".git", ".gitignore"].includes(name))
            return "Historia zmian";
        return "Konfiguracja projektu";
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
        const line = `- **[\`${label}\`](${entry.path})** — ${entry.purpose}`;
        rows.push(line);
        const group = groupFor(entry.path);
        groups.set(group, [...(groups.get(group) ?? []), line]);
    }
    const roles = ["pyproject.toml", "poetry.lock", "poetry.toml"].every(name => rows.some(row => row.includes(`[\`${name}\`]`)))
        ? "\n**Trzy różne role:** pyproject.toml określa wymagania projektu; poetry.lock zapisuje\ndokładne wersje bibliotek; poetry.toml określa sposób pracy Poetry.\n" : "";
    const tools = options.modules.filter(module => ["ruff", "pytest", "mypy"].includes(module.id));
    const tooling = tools.length ? `\nKonfiguracja narzędzi ${tools.map(tool => tool.label).join(", ")} znajduje się w pyproject.toml;\nnie wymaga osobnego pliku konfiguracyjnego dla każdego narzędzia w root.\n` : "";
    const sections = ["Kod i dokumentacja", "Środowisko i edytor", "Konfiguracja projektu", "Historia zmian"]
        .filter(group => groups.has(group)).map(group => `### ${group}\n\n${groups.get(group).join("\n\n")}`);
    return `## Struktura projektu\n\n${sections.join("\n\n")}\n${roles}${tooling}\n### Dlaczego te pliki są w katalogu głównym?\n\nNarzędzia rozpoznają projekt po plikach w standardowych lokalizacjach.\nDlatego konfiguracja zostaje tutaj, a kod i dokumentacja mają osobne katalogi.\nManifest .python-project-creator.json jest konwencją naszego kreatora;\njego przeniesienie wymagałoby dostosowania obsługi istniejących projektów.\n`;
}
const close = "<!-- /ppc:structure -->";
const digest = (body) => (0, node_crypto_1.createHash)("sha256").update(body).digest("hex");
// Only an unchanged generated block is replaced. Everything outside the block
// and a manually edited block remain user-owned.
function mergeStructureReadme(current, body) {
    const start = /<!-- ppc:structure sha256=([a-f0-9]{64}) -->\r?\n/.exec(current);
    const block = `<!-- ppc:structure sha256=${digest(body)} -->\n${body}${close}`;
    if (!start) {
        if (current.includes("<!-- ppc:structure"))
            return current;
        return current.trimEnd() + "\n\n" + block + "\n";
    }
    const end = current.indexOf(close, start.index + start[0].length);
    if (end < 0)
        return current;
    const previous = current.slice(start.index + start[0].length, end).replace(/\r\n/g, "\n");
    if (digest(previous) !== start[1])
        return current;
    return current.slice(0, start.index) + block + current.slice(end + close.length);
}
async function updateProjectStructure(root, options) {
    const uri = vscode.Uri.joinPath(root, "README.md");
    const current = await (0, workspaceFs_1.uriExists)(uri) ? await (0, workspaceFs_1.readText)(uri) : `# ${options.projectName}\n`;
    const updated = mergeStructureReadme(current, await renderProjectStructure(root, options));
    if (updated !== current)
        await (0, workspaceFs_1.writeText)(uri, updated);
}
//# sourceMappingURL=projectStructure.js.map