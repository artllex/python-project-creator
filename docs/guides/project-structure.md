# Opis struktury projektu w README

Po utworzeniu projektu otwórz README.md i sekcję „Struktura projektu”. W VS Code
Ctrl+Shift+V otwiera podgląd Markdown. Opis w krótkich grupach wyjaśnia przeznaczenie istniejących
elementów i powód ich lokalizacji. Nie powstaje dodatkowy plik w root.

## Kiedy opis się zmienia

Kreator aktualizuje opis podczas tworzenia projektu, po przygotowaniu środowiska
i przy dodawaniu modułów. Sprawdza faktyczną obecność rozpoznawanych elementów,
np. .venv, poetry.lock, tests, notebooks i reports. Nie dodaje do opisu
nieistniejących plików ani nie skanuje dowolnych plików użytkownika.

Przykład: Minimal bez modułów nie opisuje tests ani _quarto.yml. Po dodaniu
pytest opis obejmuje utworzony katalog tests; po dodaniu Quarto obejmuje też
notebooks, reports i _quarto.yml. SQLAlchemy nie wymaga osobnego pliku w root.

## Własne zmiany

Tekst poza sekcją pozostaje zachowany. Jeśli ręcznie zmienisz samą wygenerowaną
sekcję, kreator zachowa ją w całości i nie będzie jej automatycznie zastępował.
Ponowienie operacji bez zmian nie dopisuje kolejnej kopii opisu.

## Decyzja o root

Zachowujemy standardowe lokalizacje pyproject.toml, poetry.lock, poetry.toml,
.python-version i .vscode. Lokalna .venv jest świadomym wyborem kreatora,
choć środowisko może technicznie znajdować się poza projektem. README jest
stroną startową, a reszta dokumentacji jest w docs/guides. Konfiguracje Ruff,
pytest i mypy współdzielą pyproject.toml.

.python-project-creator.json to własna konwencja rozszerzenia, nie wymaganie
Pythona. Zmiana jego lokalizacji jest możliwa w przyszłości, ale wymaga
obsługi starszych projektów. Ta zmiana dodaje opis bez migracji manifestu.

Źródła zasad narzędzi: [konfiguracja Poetry](https://python-poetry.org/docs/configuration/),
[pyproject.toml](https://python-poetry.org/docs/pyproject/),
[pliki wersji uv](https://docs.astral.sh/uv/concepts/python-versions/#python-version-files).

## Walidacja tej zmiany

npm run verify: 29/29 testów, łącznie z generowaniem, dodawaniem modułów,
idempotencją, CRLF i zachowaniem ręcznych zmian README.
npm run test:host: PASS na Windows i WSL UNC w rzeczywistym hoście VS Code.
README istniejącego przykładu minimal-1 odświeżono bez ponownego tworzenia
projektu ani reinstalacji pakietów.

Źródło README jest zwykłym tekstem z prostymi nagłówkami. Opisy nie używają tabel, ozdobnych linków ani pogrubień. Stan ostatnio wygenerowanej sekcji przechowywany jest poza README, w .vscode/.python-project-creator-readme.json. Poprzedni format z komentarzem i hashem jest migrowany tylko wtedy, gdy treść nie została ręcznie zmieniona.
