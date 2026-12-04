# Manager implementation report

Stan: 4 grudnia 2026. Lokalna implementacja do przeglądu, bez publikacji.
Repozytorium pozostaje w zatwierdzonej lokalizacji; baseline v0.8.0 zachowany.

## Delivered

Kreator ma dziewięć głównych kroków: lokalizacja, szablon, wersja Pythona,
Project manager, Python manager, setup, capabilities, development tooling
i nazwa projektu. Nazwa pozostaje ostatnia i jest proponowana automatycznie.

Project manager obejmuje uv, Poetry, PDM, Hatch i Conda. Python manager obejmuje
tę samą piątkę oraz Existing Python z pełną ścieżką interpretera. Conda zarządza
Pythonem i środowiskiem łącznie; zmiana kolidującego wyboru wymaga potwierdzenia.

Wspólny pipeline obsługuje tworzenie i Add Modules. Manifest zapisuje wybrany
menedżer, dostawcę Pythona, pełną ścieżkę i dokładny patch. Dodawanie modułów
zachowuje te wybory. Adopcja lokalnego środowiska używa jego interpretera;
brakujący lub niepełny pin jest zapisywany jako zweryfikowana dokładna wersja.
Konflikt wersji zatrzymuje aktualizację.

Przewodniki, polecenia README, ustawienia VS Code, Quarto i nowe hooki odpowiadają
wybranemu środowisku. Hooki używają lokalnego Pythona, a w Conda natywnego Ruff;
nie wymagają globalnego polecenia menedżera na PATH. Istniejące ręczne hooki
i przewodniki pozostają zachowane.

## Automated checks

- npm ci: powodzenie, odtworzony package-lock, audyt npm bez zgłoszonych podatności.
- npm run verify: 49/49 testów, kontrola oficjalnych typów i pełna kompilacja.
- 44 pliki TypeScript i 44 wynikowe pliki JavaScript; nowe pliki out są dołączone
  do zmiany mimo reguły ignorowania katalogu out.
- Niezależny parser Python tomllib: poprawne pliki projektu i dostępne lockfile
  dla 13 zapisanych scenariuszy. Linki przewodników i dokładne piny: powodzenie.
- Rzeczywisty host VS Code 1.149.0: aktywacja, oba polecenia, pliki pięciu
  menedżerów, dodawanie wszystkich siedmiu modułów, ręczne JSONC, idempotencja,
  generowanie przez WSL UNC i roundtrip URI Remote WSL: powodzenie.

## Real Windows and WSL processes

Dla każdego z pięciu menedżerów sprawdzono na Windows i Ubuntu-22.04 w WSL:
utworzenie Minimal bez instalacji pakietów projektu, dodanie profilu Strict,
instalację, import pakietu, pytest z coverage, Ruff lint/format i mypy.
Potwierdzono zachowanie pinu, ręcznych ustawień JSONC, komentarzy TOML,
przewodników i idempotencję aktualizacji. Dla Conda zachowano komentarz YAML.

Rozwiązane wersje Pythona w tych uruchomieniach:

- uv: Windows 3.11.15; WSL 3.11.18.
- Poetry: Windows i WSL 3.11.14.
- PDM: Windows i WSL 3.11.18.
- Hatch: Windows i WSL 3.11.18.
- Conda: Windows i WSL 3.11.18.

Różnice wynikają z katalogów dostawców i wersji CLI. Testowane narzędzia:
uv 0.12.1 na Windows i 0.13.13 w końcowych testach WSL, Poetry 2.2.1,
PDM 2.29.8, Hatch 1.18.2 oraz Conda 26.9.4.

Dodatkowo sprawdzono połączenia Poetry + uv oraz Hatch + PDM na Windows,
a także istniejący interpreter z uv na Windows i WSL. Trzynaście zachowanych
wyników pełnej macierzy obejmuje dziesięć par jednakowych menedżerów oraz trzy
dodatkowe scenariusze. Osobny dodatkowy test Windows Existing Python także przeszedł.

Testy hooków obejmują pre-commit run --all-files i rzeczywisty lokalny commit
w dziesięciu projektach testowych: pięć menedżerów razy Windows/WSL.
Wszystkie przeszły. Nie są to commity ani publikacje zdalne.

Osobny test Windows files-only dla pięciu menedżerów deklaruje Ruff i sprawdza
brak jego instalacji. uv, Poetry i PDM tworzą lockfile; Hatch odkłada blokowanie;
Conda zapisuje specyfikację i migawkę faktycznie zainstalowanego środowiska.
Conda z wymaganiem httpx[http2] przeszła także zatwierdzoną ścieżkę PyPI.
Nie instalowano sterowników baz danych ani pyodbc.

## Fixes found during validation

- Poetry zwraca błąd przy instalowaniu już obecnego Pythona: teraz istniejąca
  zgodna instalacja jest wykrywana i używana ponownie.
- Hatch nie instaluje automatycznie źródeł projektu w wcześniej utworzonej
  pustej .venv: dodano jawną instalację editable po synchronizacji.
- Hatch wymaga zgodnego instalatora i lockera do zastosowania blokady:
  konfiguracja używa uv/uv; starszy Hatch niż 1.18.2 jest odrzucany przed zapisem.
- Conda dopuszczała pakiety z katalogu użytkownika: środowisko ustawia
  PYTHONNOUSERSITE=1. YAML zachowuje komentarze, ręczne ograniczenia i wpisy pip.
- Natywny pakiet Ruff w Conda jest programem, bez modułu python -m ruff:
  hook używa lokalnego programu odpowiedniego dla Windows/WSL.
- Poetry w WSL wymagało spójnego PATH także w skrypcie przygotowania środowiska.
- Tymczasowy katalog /tmp był usuwany po automatycznym wyłączeniu WSL:
  końcowe narzędzia i projekty testowe korzystają z /var/tmp/ppc-validation.

## Documentation

Zaktualizowano README ENG i PL, USER_GUIDE, DEVELOPMENT, specyfikację i roadmapę.
Przewodniki implementacji: guides/project-manager.md oraz guides/python-managers.md.
Generator dobiera przewodnik menedżera, Pythona, VS Code i wybranych modułów.
Przy dodawaniu modułów nie nadpisuje ręcznie zmienionych przewodników.

Polecenia przewodników używają rzeczywistego menedżera, właściwej lokalizacji
interpretera i poprawnej procedury instalacji, również po trybie files-only.
README pozostaje prostym Markdown czytelnym bez podglądu renderowanego.

## Limits before release

- Testy procesów korzystają z adaptera API VS Code. Osobny test hosta jest
  rzeczywisty, lecz nie klika całej sekwencji dziewięciu okien kreatora.
- Instalacje szablonów innych niż Minimal nie były częścią tej macierzy.
  Pełne testy zgodności ciężkich bibliotek i wszystkich kombinacji pozostają
  etapem przygotowania wydania.
- Poetry oznacza pobieranie Pythona jako eksperymentalne. Hatch nie udostępnia
  każdego dokładnego patcha; nieobsługiwane żądanie kończy się błędem.
- Hatch w trybie files-only nie generuje lockfile, ponieważ blokowanie także
  instaluje zależności. Wyjaśniają to komunikat i przewodnik.
- Conda obsługuje obecnie conda-forge, wymaga wcześniej zainstalowanej dystrybucji
  i potwierdzenia przejścia do PyPI. Migawka explicit jest platformowa; lista pip
  to inwentarz diagnostyczny. Files-only nie blokuje niezainstalowanych pakietów.
- toolPaths dotyczy uruchamiania narzędzi przez rozszerzenie. Polecenia wpisywane
  samodzielnie w terminalu wymagają dostępnego CLI lub jego pełnej ścieżki.
- Zapis wielu plików i procesy zewnętrzne nie są jedną transakcją z rollbackiem.
- Nie wykonano publikacji, VSIX ani pełnej lokalizacji interfejsu PL/ENG.

## Reproduction

Z katalogu repozytorium:

    npm ci
    npm run verify
    npm run test:host
    node tests/manager.integration.js pdm pdm

Pierwszy argument wybiera menedżer projektu, drugi dostawcę Pythona. Narzędzia
muszą być dostępne przed testem; braki nie są automatycznie zatwierdzane.
Ustaw PPC_TOOL_PATHS jako mapę JSON, aby wskazać inne lokalizacje CLI.
PPC_WSL=Ubuntu-22.04 wybiera WSL, PPC_FILES_ONLY_CHECK=1 osobny test bez instalacji,
a PPC_TEST_EXTRAS=1 sprawdza również fallback PyPI w Conda.
Testy pobierające Pythona uruchamiaj kolejno, aby nie aktualizować równolegle
tej samej współdzielonej instalacji dostawcy. Więcej szczegółów w DEVELOPMENT.md.
