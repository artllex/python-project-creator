# Python Project Creator

[Wersja angielska](README.md)

Przygotuj projekt Python dopasowany do tego, co chcesz zrobić — od prostego
skryptu po analizę danych i uczenie maszynowe.

Kreator prowadzi Cię przez wybór ustawień, tworzy strukturę plików i pomaga
przygotować środowisko. W projekcie znajdziesz również praktyczne przewodniki
oraz opis, do czego służą poszczególne pliki.

## Wybierz punkt startowy

- Projekt minimalny — prosty projekt, który rozbudujesz według potrzeb.
- Analiza danych — statystyka, przetwarzanie danych i wykresy.
- Uczenie maszynowe — trenowanie i porównywanie modeli.
- Marketing bayesowski — analizy marketingowe i modelowanie bayesowskie.
- Biblioteka — własny pakiet Python do ponownego wykorzystania.

Każdy punkt startowy można uzupełnić o dodatkowe funkcje i narzędzia.

## Pracuj z Databricks

Wybierz Databricks w kreatorze nowego projektu albo uruchom polecenie
Python Project Creator: Configure Databricks w istniejącym repozytorium.
Zachowasz strukturę firmy lub dodasz przykładowy notebook, kod Python i testy.
Kreator zachowuje istniejącą konfigurację i dodaje przewodnik. Połączenie,
wybór zasobów obliczeniowych i uruchamianie obsługuje oficjalne rozszerzenie Databricks.

## Utwórz pierwszy projekt

1. Otwórz paletę poleceń VS Code: Ctrl+Shift+P.
2. Wybierz polecenie Python Project Creator: New Project.
3. Przejdź przez kreator i zatwierdź proponowaną nazwę projektu.

Wybierzesz lokalizację, szablon i dostawcę Pythona. Przy zarządzanym Pythonie
wskażesz wersję; istniejący interpreter dostarczy własną. Następnie wybierzesz
menedżera projektu: uv, Poetry, PDM, Hatch albo Conda. Conda obsługuje obie role. Możesz również włączyć Git, instalację
pakietów i otwarcie projektu w nowym oknie.

Brakujące narzędzia są instalowane po Twojej zgodzie.

## Zacznij od małego projektu

Gdy pojawi się potrzeba rozbudowy, uruchom polecenie
Python Project Creator: Add Modules to Current Project.

Do istniejącego projektu dodasz między innymi:

- Jupyter — notatniki do eksperymentów i analiz.
- Quarto — raporty łączące opis, kod i wyniki.
- SQLAlchemy — dostęp do baz danych; sterowniki konkretnej bazy dodaje się osobno.
- Ruff, pytest, mypy i pre-commit — formatowanie, testy i kontrolę jakości kodu.
- GitHub Actions — automatyczne kontrole projektu umieszczonego w GitHub.
- PySpark Local lub Spark Connect — obliczenia lokalne albo istniejący serwer Spark.
- Serwis REST — aplikację FastAPI z punktem kontroli działania i testem.
- Klient HTTP — żądania z ograniczoną liczbą ponowień.
- Poczta SMTP — świadome wysyłanie z TLS, bez dodatkowej biblioteki.

Kreator uwzględnia zależności między modułami i zachowuje Twoją ręczną
konfigurację podczas rozbudowy projektu.

## Poznaj swój projekt

Plik README wyjaśnia, co znajduje się w projekcie. Krótkie przewodniki
pokazują pierwsze przykłady, oczekiwane wyniki i rozwiązania częstych problemów.
Polecenie Python Project Creator: Refresh Project Guides odświeża niezmienione
przewodniki w istniejącym projekcie, zachowując Twoje notatki.

Możesz zacząć od niewielkiego projektu i poznawać kolejne możliwości wtedy,
gdy będą Ci potrzebne.

## Więcej informacji

Dokumentacja szczegółowa jest obecnie dostępna po angielsku:

- [Obsługa kreatora, wymagania i moduły](docs/USER_GUIDE.md)
- [Rozwój rozszerzenia i zakres weryfikacji](docs/DEVELOPMENT.md)

Nazwy poleceń powyżej odpowiadają ich obecnym podpisom w VS Code.
Sam interfejs kreatora jest obecnie angielski.


## Opcjonalna konfiguracja edytora

Kreator pozwala wybra� formatowanie przy zapisie, formatowanie dokument�w
i konfiguracji oraz j�zyk�w webowych, zadania, debugowanie Pythona i podstawow�
analiz� Pylance. Mo�na zainstalowa� brakuj�ce rozszerzenia albo zapisa� same
rekomendacje. Opcje s� dobrowolne; ustawienia dotycz� projektu. Instrukcja krok
po kroku znajduje si� w generowanym przewodniku VS Code. Formatowanie kodu
osadzonego wed�ug j�zyka pozostaje osobnym MS-15.
