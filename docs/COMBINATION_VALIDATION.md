# Manager combinations

## Roles

Python manager dostarcza interpreter: instaluje Pythona lub wskazuje już istniejący.
Project manager zarządza razem środowiskiem i zależnościami projektu.
Nie mamy osobnych pytań o właściciela środowiska oraz instalatora bibliotek.

Przykład: Python manager uv + Project manager Poetry oznacza, że uv pobiera
Pythona, a Poetry tworzy .venv, rozwiązuje zależności, zapisuje poetry.lock
i instaluje pakiety. uv nie synchronizuje równolegle bibliotek w tej .venv.

## Complete selection matrix

Wiersze: Python manager. Kolumny: Project manager.
OK oznacza obsługiwaną parę ról. — oznacza konieczność wyboru Conda/Conda
lub anulowania; pipeline odrzuca niespójną parę przed uruchamianiem narzędzi.

| Python manager | uv | Poetry | PDM | Hatch | Conda |
| --- | --- | --- | --- | --- | --- |
| uv | OK | OK | OK | OK | — |
| Poetry | OK | OK | OK | OK | — |
| PDM | OK | OK | OK | OK | — |
| Hatch | OK | OK | OK | OK | — |
| Existing Python | OK | OK | OK | OK | — |
| Conda | — | — | — | — | OK |

To 21 obsługiwanych i 9 niedopuszczanych par.

Każda z pierwszych pięciu pozycji dostarcza interpreter dla dowolnego z czterech
menedżerów środowiska .venv. Zmienia się pochodzenie Pythona i jego dostępne
wersje; właścicielem bibliotek pozostaje wybrany Project manager.
Windows i WSL używają odrębnych instalacji narzędzi i interpreterów.

## Why Conda is coupled

Conda zarządza Pythonem, środowiskiem .conda oraz pakietami natywnymi i Python.
W naszym rozszerzeniu nie wstawiamy pakietów Conda do .venv utworzonej przez uv,
Poetry, PDM lub Hatch. Nie tworzymy też drugiej .venv nad środowiskiem Conda.

Dlatego uv do środowiska + Conda do bibliotek nie jest obsługiwaną konfiguracją.
Tak samo dotyczy to Poetry/PDM/Hatch do środowiska i Conda do bibliotek.
Conda jako dostawca Pythona do innej .venv jest technicznie możliwa w innych
workflow, ale nie jest zaimplementowaną parą naszego kreatora.

Existing Python nie oznacza zakazu ponownego użycia istniejącego środowiska
Conda: adopcja takiego projektu zachowuje Conda jako właściciela obu ról.

Conda może używać pip we własnym środowisku dla brakujących pakietów, po zgodzie.
To odrębna sytuacja od przekazania całego zarządzania zależnościami do uv/Poetry.
Dokumentacja Conda zaleca instalację pakietów Conda przed pip, a przy kolejnych
zmianach środowiska mieszanego zaleca jego odtworzenie zamiast swobodnego
przeplatania instalatorów. Sam udany test nie usuwa tego ograniczenia.

Źródło: https://docs.conda.io/projects/conda/en/latest/user-guide/tasks/manage-environments.html#using-pip-in-an-environment

## Differences that remain

- uv jako Python manager korzysta z własnego katalogu wersji Pythona.
- Poetry jako Python manager używa eksperymentalnej funkcji pobierania Pythona;
  jego katalog może oferować inny najnowszy patch niż uv lub PDM.
- PDM jako Python manager pobiera obsługiwany CPython i przekazuje pełną ścieżkę.
- Hatch jako Python manager używa swoich dystrybucji; nie każdy dokładny patch
  jest oferowany. Nieobsługiwane żądanie kończy się błędem zamiast podmiany wersji.
- Existing Python nie instaluje interpretera. Weryfikujemy pełną ścieżkę i wersję.
- Hatch jako Project manager używa w tej implementacji backendu uv do lock/sync.
  Wybór innego Python manager nie usuwa tego wewnętrznego backendu Hatch.

Gdy uv, Poetry, PDM albo Hatch jest Project manager, to on zarządza zależnościami
i środowiskiem. Nie należy ręcznie synchronizować tej samej .venv drugim
menedżerem, bo jego plik blokady i konfiguracja nie opisują zmian drugiego narzędzia.

## Manual examples

Po zakończeniu automatycznej macierzy proponowane są trzy próby użytkownika.
W każdej: szablon Minimal, Python 3.11, instalacja pakietów i otwarcie nowego okna.

1. Windows: Project manager uv, Python manager uv, profil Custom bez modułów.
   Sprawdzamy prosty start, wybór interpretera i opis plików.
2. Windows: Project manager Poetry, Python manager uv, profil Standard, Git.
   Sprawdzamy rozdzielenie ról, pytest/Ruff i hook podczas commita.
3. Windows lub WSL: Project manager Conda, Python manager Conda, profil Strict, Git.
   Sprawdzamy .conda, environment.yml i odmienne zarządzanie środowiskiem.

Opcjonalnie czwarta próba w WSL: Project manager Hatch + Python manager PDM,
profil Strict. Pokazuje połączenie nowych menedżerów i poprawne środowisko WSL.

Przy brakującym CLI kreator poprosi o instalację lub wskazanie programu.
Narzędzia testowe PDM/Hatch i Miniforge były izolowane, więc ich obecność w testach
nie oznacza globalnej dostępności poleceń w terminalu użytkownika.

## Test results

Weryfikacja 5 grudnia 2026: Windows 21/21, WSL 21/21 — razem 42/42.
Każda obsługiwana para została uruchomiona ponownie na obu platformach.
Dziewięć niedopuszczanych par sprawdzono w teście polityki zgodności; dodatkowy
test obejmował potwierdzanie Conda/Conda i anulowanie. Dwa testy przeszły.
Nie zmieniano kodu rozszerzenia. Nie wystąpił błąd wymagający poprawki.
Scenariusz: Minimal files-only, dodanie Strict i instalacja, import pakietu,
pytest z coverage, Ruff lint/format, mypy, wykonanie pre-commit, zachowanie pinu,
ręcznego JSONC/TOML i przewodnika oraz idempotencja ponownej aktualizacji.
To testy rzeczywistych procesów z adapterem API VS Code, a nie klikanie kreatora.
Nie obejmują całej przestrzeni wersji Pythona i ciężkich szablonów domenowych.

## Reproduction

Z repozytorium po kompilacji, z przygotowanymi narzędziami testowymi:

    powershell -File tests/run-manager-matrix.ps1
    powershell -File tests/run-manager-matrix.ps1 -Wsl

Skrypt zapisuje wyniki i logi w .runtime-tests. Przebiegi w danym systemie
są sekwencyjne, aby nie aktualizować równolegle współdzielonego interpretera.
PPC_TOOL_PATHS pozwala wskazać lokalizacje narzędzi. WSL domyślnie używa
Ubuntu-22.04 i narzędzi w /var/tmp/ppc-validation.
