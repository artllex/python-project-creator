# Python Project Creator

[Wersja angielska](README.md)

Przygotuj projekt Python dopasowany do tego, co chcesz zrobić — od prostego
skryptu po analizę danych i uczenie maszynowe.

Kreator prowadzi Cię przez wybór ustawień, tworzy strukturę plików i pomaga
przygotować środowisko. W projekcie znajdziesz również praktyczne przewodniki
oraz opis, do czego służą poszczególne pliki.

## Wybierz punkt startowy

| Grupa | Presety w kreatorze |
|---|---|
| Własny wybór | Custom |
| Analiza danych | Data Analysis; Statistics & Econometrics; Bayesian |
| Modelowanie | Machine Learning; AutoML; Deep Learning |
| Generatywne AI | Local Generative Models; LLM Applications - API |

Opisy przedstawiają zastosowanie, biblioteki startowe i proponowane capabilities.
Wariant deep learning wybierzesz w Step 2, a biblioteki zmienisz w Step 3. Tworzenie i publikowanie bibliotek
pozostaje w capabilities. Wszystkie wybory można zmienić w kolejnych etapach.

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

Kreator pozwala wybrać formatowanie przy zapisie, formatowanie dokumentów
i konfiguracji oraz języków webowych, zadania, debugowanie Pythona i podstawową
analizę Pylance. Można zainstalować brakujące rozszerzenia albo zapisać same
rekomendacje. Opcje są dobrowolne; ustawienia dotyczą projektu. Instrukcja krok
po kroku znajduje się w generowanym przewodniku VS Code. Formatowanie kodu
osadzonego według języka pozostaje osobnym MS-15.
### Presety i biblioteki według zastosowania

Step 2 wybiera template/preset: Minimal, Data Science, Machine Learning, AutoML,
Marketing, Econometrics lub Package. Step 3 zaznacza jego biblioteki i pozwala
zmienić wybór w pełnym katalogu pogrupowanym według zastosowania. Grupy obejmują
obliczenia numeryczne, przygotowanie danych (pandas/Polars), dostęp do danych,
statystykę i ekonometrię, modelowanie bayesowskie, marketing, ML, AutoML,
optymalizację, interpretację oraz wizualizację. Każda biblioteka występuje raz;
Grupy można łączyć. ML nie zaznacza PyCaret, a AutoML go zaznacza.
Step 7 pozwala włączyć jeden krótki przykład; domyślnie jest wyłączony.
Istniejący projekt rozszerzysz poleceniem **Python Project Creator: Change Template
and Libraries**. Zmiany są addytywne: odznaczenie nie odinstalowuje zależności.

Presety AI, podzial capabilities i import list bibliotek opisano w [AI libraries and import](docs/AI_LIBRARIES_AND_IMPORT.md).

Wybierz preset w Step 2, a wariant w pośrednim Step 2.1. Data Analysis i Statistics & Econometrics są bezpośrednimi wyborami; modele ML mają wybór wielokrotny. Ostatnie zatwierdzone warianty są pamiętane osobno dla każdego presetu także po ponownym uruchomieniu VSC. Step 3 nadal pozwala zmieniać biblioteki.

Capabilities wybierzesz w Step 4, przed menedżerami Pythona i projektu.
