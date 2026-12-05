# Code cleanup implementation

## Result

Wdrożono etapowe porządkowanie na gałęzi fix/v0.8.1-stability, w dotychczasowym
katalogu rozszerzenia. Punktem odniesienia był f079168. Nie publikowano rozszerzenia.

- Usunięto martwy kod, starą instalację Poetry i nieużywaną obsługę hooka.
  TypeScript kontroluje nieużywane importy, zmienne i parametry.
- Dodano przypięty Prettier, wspólne formatowanie i .editorconfig.
- Ujednolicono dane menedżerów i zgodność Condy. Odczyt starszego manifestu
  uzupełnia domyślne role Poetry/uv. Picker Pythona zwraca wyłącznie swój wybór;
  nie przypisuje tymczasowego menedżera bibliotek.
- Pipeline przekazuje rozstrzygniętą kopię konfiguracji zamiast zmieniać wejście
  kreatora. Usunięto puste uvExecutable z runtime innych providerów.
- Nowy pyproject powstaje przez jawne składanie konfiguracji backendu.
  Przewodniki znajdują się w resources/guides; jawne placeholdery zastąpiły
  przerabianie instrukcji Poetry na instrukcje pozostałych menedżerów.
- Dodano plan zmian plikowych przed zapisem, kontrolę konfliktów i pomijanie
  identycznych treści. Dokumentacja korzysta z tego samego planu. Niepoprawny
  stan README, JSONC, TOML lub obsługiwany YAML zatrzymuje zapis.
- Po błędzie zapisu plan próbuje odtworzyć wcześniej zmienione pliki.
  Wykryte równoległe zmiany użytkownika pozostawia do przeglądu.
- Ujednolicono polecenia Poetry/uv między Windows i WSL. Procesy rozróżniają
  brak programu, nieudane wykonanie, anulowanie, limit czasu i limit wyniku.
  Sprawdzenia wersji menedżerów mają limit 15 sekund; instalacje nie otrzymały
  takiego krótkiego limitu. Przechwytywanie wyniku ma jawny limit 32 MiB;
  przekroczenie kończy operację błędem, zamiast zwracać niepełny JSON/snapshot.
- Anulowanie kończy drzewo procesów Windows i wydzieloną grupę Linux w WSL.
  Skrypt zakończenia przekazywany jest przez stdin, co zapobiega uszkodzeniu
  cytowania argumentów przez transport WSL. WSL używa setsid z util-linux.
- Brak API wyboru środowiska Pythona nie powoduje już fałszywego komunikatu
  o pomyślnym ustawieniu interpretera.
- Podzielono testy menedżerów według zachowania i wydzielono wspólne atrapy.
  Picker sprawdzany jest przez zdarzenia, bez emulowania starego formularza.
- verify kompiluje raz; kompilacja usuwa nieaktualne pliki wynikowe usuniętych
  źródeł. Zasoby developerskie Prettier i skrypty wykluczono z VSIX.

## Validation

- npm ci: powodzenie; audyt npm zgłosił 0 podatności.
- npm run verify: 66/66 testów.
- npm run format:check: powodzenie.
- Windows: 21/21 obsługiwanych par Python provider / project manager.
- WSL Ubuntu-22.04: 21/21 obsługiwanych par.
- Scenariusze obejmowały Minimal, tworzenie files only, dodanie Strict i instalację,
  dokładny pin Pythona, pytest, Ruff, mypy, import pakietu, hook Git, zachowanie
  ręcznych zmian i idempotencję.
- Rzeczywisty host VS Code 1.149.0: aktywacja, generowanie dla pięciu menedżerów,
  dodanie siedmiu modułów, ręczne JSONC, idempotencja, WSL UNC i Remote WSL URI.
  Sprawdzono rzeczywistą akceptację i anulowanie QuickPick.
- Osobny test rzeczywistego WSL potwierdził zakończenie potomnego procesu Linux.
- Nowe regresje sprawdzają konflikt edycji przed zapisem, odtworzenie plików po
  awarii, późny błąd README/YAML, limity procesów, zakończenie potomka Windows,
  niezmienność wejścia kreatora, brak API interpretera i pojedynczy stat elementu.

Dowody lokalne: .runtime-tests/cleanup-verify.log, cleanup-format.log,
cleanup-host.log, combinations-windows.json, combinations-wsl.json oraz
matrix-*-result.json i logi poszczególnych kombinacji.
Historycznych raportów wcześniejszych wersji nie zmieniano.

## Performance decisions

Usunięto podwójny stat każdego istniejącego elementu opisu struktury oraz drugi
zapis PYTHONNOUSERSITE przy instalacji Condą. Zapis identycznych planowanych
plików jest pomijany. Każde polecenie raportuje czas wykonania.

Pomiar 500 powtórzeń dwóch odczytów tablic i wyszukania sekcji w próbce TOML
467 B: średnio około 0,13 ms na zestaw. To mała próbka, bez reprezentatywnego
dużego ręcznego dokumentu. Nie uzasadnia przepisywania parsera ani wprowadzania
cache: zachowano sprawdzoną edycję chroniącą komentarze i ręczną konfigurację.
Nie deklaruje się procentowego przyspieszenia całego kreatora bez porównania
tego samego scenariusza przed i po zmianie.

## Remaining release validation

Pełny przebieg wszystkich okien kreatora, ręczne wklejanie ścieżek w rzeczywistym
GUI, instalacje ciężkich szablonów i spakowany VSIX pozostają w etapie wydania.
Wklejanie, błędne ścieżki i Browse mają regresje zdarzeń pickera; nie oznacza to
automatycznego pełnego testu wszystkich okien.

Zapis plików i instalacja pakietów nie tworzą jednej transakcji. Po awarii mogą
pozostać nowe puste katalogi; nie cofamy zmian wykonanych przez instalatory.
Jeśli odtworzenie pliku jest niemożliwe, błąd wskazuje pliki wymagające przeglądu.
Nie oznaczono całego rozszerzenia jako stabilnego wydania.

Dodatkowy pomiar Windows: dziewięć zapytań conda search dla bibliotek Data Science
wykonało się kolejno w 157 s, a następująca po nim próba z trzema zapytaniami
równolegle w 5 s. Kolejność i cache nie były kontrolowane między próbami; wynik
nie dowodzi takiego przyspieszenia dzięki równoległości. Nie zmieniano na tej
podstawie produkcyjnej kolejności zapytań. Dalszy pomiar wymaga powtórzeń przy
porównywalnym stanie cache. Usunięcie podwójnego zapisu Condy jest wdrożone.
