# Python Project Creator

[Wersja angielska](README.md)

Przygotuj projekt Python dopasowany do tego, co chcesz zrobić — od prostego
skryptu po analizę danych i uczenie maszynowe.

Kreator prowadzi Cię przez wybór ustawień, tworzy strukturę plików i pomaga
przygotować środowisko. W projekcie znajdziesz również praktyczne przewodniki
oraz opis, do czego służą poszczególne pliki.

## Zacznij od małego projektu

Gdy pojawi się potrzeba rozbudowy, uruchom polecenie
Python Project Creator: Add Modules to Current Project.

Do istniejącego projektu dodasz między innymi:

- Jupyter — notatniki do eksperymentów i analiz.
- Quarto — raporty łączące opis, kod i wyniki.
- SQLAlchemy — dostęp do baz danych; sterowniki konkretnej bazy dodaje się osobno.
- Ruff, pytest, mypy i pre-commit — formatowanie, testy i kontrolę jakości kodu.

Kreator uwzględnia zależności między modułami i zachowuje Twoją ręczną
konfigurację podczas rozbudowy projektu.

## Poznaj swój projekt

Plik README wyjaśnia, co znajduje się w projekcie. Krótkie przewodniki
pokazują przydatne polecenia i podstawową obsługę wybranych narzędzi.

Możesz zacząć od niewielkiego projektu i poznawać kolejne możliwości wtedy,
gdy będą Ci potrzebne.

## Funkcje

- Presety analityczne, statystyczne, bayesowskie, ML, AutoML i AI oraz własny wybór.
- Własne presety, pamięć wyborów, dodatkowe wymagania i import list bibliotek.
- Raporty, notebooki, śledzenie eksperymentów, wykresy, dostęp do danych i API.
- Ruff, pytest z pokryciem, mypy, pre-commit, GitHub Actions i narzędzia dystrybucji.
- Formatowanie i poprawki przy zapisie, zadania, debugowanie i rekomendacje rozszerzeń.
- Formatowanie kodu osadzonego w Markdown/Quarto bez wykonywania kodu.
- Rozbudowa projektu z zachowaniem zależności i ręcznie zmienionej konfiguracji.
- Krótkie przykłady na życzenie, domyślnie wyłączone, oraz przewodniki projektu.

## Pierwszy projekt

1. Zainstaluj [Python Project Creator](https://marketplace.visualstudio.com/items?itemName=artllex.python-project-creator) z panelu Rozszerzenia w VS Code.
2. Otwórz zaufany folder. W palecie Ctrl+Shift+P uruchom
   **Python Project Creator: New Project**.
3. Wybierz lokalizację, preset, biblioteki i funkcje programu.
4. Wybierz środowisko: **Existing**, **Local**, **Spark** albo **Databricks**.
5. Local i Spark prowadzą do wyboru wersji i dostawcy Pythona, a następnie
   osobnego menedżera bibliotek. Existing odczytuje wersję wskazanego interpretera.
   Databricks przygotowuje pliki do pracy z workspace bez lokalnej instalacji Pythona.
6. Wybierz narzędzia programistyczne, ustawienia edytora, instalację i nazwę projektu.

Obsługiwane menedżery: **uv, Poetry, PDM, Hatch, Conda**. Conda obsługuje obie role.
Narzędzia Windows i WSL są konfigurowane oddzielnie. Brakujące narzędzia wymagają
zgody na instalację. Pobieranie pakietów wymaga sieci; przejściowe błędy uv są ponawiane.

## Polecenia

W kategorii **Python Project Creator** są dostępne:
**New Project**, **Add Modules to Current Project**, **Change Template and Libraries**,
**Configure Databricks**, **Use Project Interpreter**, **Refresh Project Guides**
oraz **Configure Tool Installation**.

**Wydanie Public Preview.** Zobacz [wymagania i ograniczenia](#wymagania-i-ograniczenia).

## Wymagania i ograniczenia

Wymagany VS Code 1.100 lub nowszy i zaufanie do folderu. Instalacja może pobierać
narzędzia, Pythona i pakiety. Sekrety przechowuj poza repozytorium.
Spark Connect potrzebuje zgodnego serwera: kreator przygotowuje klienta, nie serwer.
Databricks wymaga workspace i oficjalnego rozszerzenia. Renderowanie Quarto wymaga
jego CLI. SDK dostawców API wymagają własnych danych dostępu; kreator nie wysyła
zapytań do dostawców ani nie pobiera modeli.

- Bieżący test wykonania na serwerze Spark Connect pozostaje do ukończenia.
- Rozszerzenie Databricks 3.3.0 może wysyłać zadania `.py` na Serverless z kanałem
  Client-1 nieobsługiwanym przez workspace. Sam wybór wersji compute tego nie naprawia.
  Wykonywanie notebooków jest osobną ścieżką. PPC nie modyfikuje rozszerzenia Databricks.
- Nie przetestowano wszystkich konfiguracji AI/GPU i kombinacji Windows/WSL.
- Automatyczny wybór lokalnego kernela Jupyter zależy od API rozszerzenia Jupyter;
  czasami potrzebny będzie wybór ręczny. Własne języki i kernele są zachowywane.
- Użytkownik powinien sprawdzić importowane wymagania i instalowane pakiety.

## Rozwój i pomoc

Budowanie rozszerzenia: **npm ci**, **npm run verify**, **npm run package:preview**.
Node/npm są potrzebne do rozwoju rozszerzenia, nie do pracy w projektach Pythona.

[Błędy i propozycje](https://github.com/artllex/python-project-creator/issues).
Podaj wersję VS Code i systemu, menedżery oraz komunikat z panelu Output > Python
Project Creator po usunięciu sekretów. Nie zamieszczaj tokenów ani haseł.

[Dokumentacja rozwoju](https://github.com/artllex/python-project-creator/blob/main/docs/DEVELOPMENT.md), [plan](https://github.com/artllex/python-project-creator/blob/main/docs/ROADMAP.md),
[historia zmian](CHANGELOG.md). Starsze raporty opisują historyczny układ kreatora.

## Licencja

[MIT](LICENSE).
