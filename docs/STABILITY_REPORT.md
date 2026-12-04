# Python Project Creator 0.8.1 — raport stabilizacji

Data: 4 grudnia 2026. **Kandydat do przeglądu, nie oznaczony jako wydanie stabilne.**

## Stan i ciągłość

- Praca pozostała w C:\CODE\temp\ChatGPT\python-project-creator-v13\python-project-creator-v13.
- Zatwierdzony projekt PM: 267edc74-3496-441a-b398-c810bc31b359; plan PM rozdziela stabilizację i przyszłe wersje.
- main i tag v0.8.0 wskazują baseline 6d5b897c96428f4cac6e3ffd34d6a19686886052.
- Wszystkie 123 pliki baseline porównano SHA256 z oryginalnym ZIP: identyczne bajtowo,
  łącznie z 34 dostarczonymi JS i 34 mapami w out.
- Gałąź robocza do przeglądu: fix/v0.8.1-stability. Nie wykonano merge do main ani publikacji.
- Pełny brief: [PROJECT_SPEC.md](PROJECT_SPEC.md); przyszłe funkcje: [ROADMAP.md](ROADMAP.md).

## Wykorzystanie kandydata

Znaleziono C:\Users\arkad\Downloads\python-project-creator-0.8.1-candidate.zip.
SHA256: 74ca15b1fccc7261398c60771cff603a5e87d0417a34266bb242ec7565beabb8.
Zmiany porównano z lokalną kopią przed importem. Wykorzystano źródła i regresje
kandydata, a następnie poprawiono je lokalnie. Jego prebuilt out i deklarowane
wyniki nie stanowiły dowodu kompilacji: out odtworzono z TypeScript i oficjalnych typów.
Commitów 5b0c297/e611ea4 z opisu kandydata nie importowano jako lokalnej historii.

## Wprowadzone poprawki

- TOML: pełna walidacja przez smol-toml 1.9.1; wstawianie nowych
  zależności na granicach struktury bez serializacji starej zawartości. Zachowane
  apostrofy, komentarze, wersje, extras, markery, obce sekcje i include-group.
  Normalizacja nazw zapobiega dodawaniu duplikatów. Nieobsługiwane konstrukcje
  i błędy dokumentu zatrzymują zapis. Ręczne tabele inline również są wykrywane.
- JSONC: parser Microsoft jsonc-parser 3.3.1; komentarze, BOM,
  CRLF, trailing commas i istniejące wartości zostają. Dopisywane są brakujące
  ustawienia; rekomendacje uwzględniają unwantedRecommendations. Błędy i duplikaty
  kluczy powodują odmowę aktualizacji, zamiast zastąpienia pliku pustym obiektem.
- Updater: przygotowanie TOML i obu plików VS Code przed pierwszym zapisem;
  dodawane są zależności wyłącznie nowych modułów, bez odtwarzania usuniętych
  ręcznie zależności szablonu. Usunięta błędna sygnatura updateVscodeFiles.
- Workspace Trust: manifest untrustedWorkspaces.supported=false oraz kontrole
  w obu poleceniach, wspólnym provisionerze i najniższym runnerze procesów.
- Windows/WSL: poprawne przyjęcie URI vscode-remote z authority wsl+dystrybucja;
  zachowane mapowanie UNC, Linux path i routing do wskazanej dystrybucji.
- Manifest: znane szablony/moduły/profile, unikalność modułów, zależności modułów,
  wymagania profilu, nazwy, dokładna wersja resolved, zgodność requested/resolved
  i kontrola konfliktu z istniejącym .python-version. Utrzymane przypięcie patcha
  przy dodawaniu modułów. Adopcja nadal wymaga zgody użytkownika.
- Poetry: jawne lock zarówno przy install, jak i bez instalacji pakietów;
  lokalna .venv, pełna ścieżka interpretera i weryfikacja rzeczywistej wersji.
- Przewodniki: istniejący indeks, przewodniki, README i pliki modułów pozostają;
  do indeksu dopisywane są brakujące linki. Przewodnik VS Code opisuje WSL i UNC.
- Usunięto autora i e-mail narzucone w generowanym pyproject.toml. Publisher
  w package.json pozostaje identyfikatorem rozszerzenia.
- Dodano package-lock.json, oficjalne typy VS Code przypięte do 1.100.0 oraz
  runtime biblioteki parserów. Pakowanie nie wyklucza już tych bibliotek;
  ignoruje lokalne metadane PM i artefakty testowe.

## Faktycznie wykonane sprawdzenia

| Sprawdzenie | Wynik | Zakres |
| --- | --- | --- |
| npm ci | PASS | Czysta instalacja z lockfile, oficjalne typy |
| npm run verify | PASS, 28/28 | Pełna kompilacja TypeScript i regresje |
| npm audit | PASS | 0 zgłoszonych podatności w końcowych zależnościach |
| npm run test:runtime | PASS | Rzeczywiste procesy Windows, adapter tylko dla API/UI VS Code |
| npm run test:host | PASS | Rzeczywisty host VS Code 1.149.0 i workspace.fs, Windows oraz WSL UNC |
| Python tomllib | PASS, 17 dokumentów | 10 wariantów pięciu szablonów plus projekty testowe |
| Baseline SHA256 | PASS, 123/123 | Każdy blob Git identyczny z ZIP v13 |
| git diff --check | PASS | Brak błędów whitespace |

Regresje obejmują tworzenie projektu i dodanie wszystkich siedmiu modułów,
idempotencję, nieprawidłowe TOML/JSONC bez zapisania zmian, ręczne ograniczenia
zależności i ustawienia, ręczne przewodniki/indeks/README/smoke test, konflikty
manifestu, adopcję za zgodą oraz Workspace Trust przed wykonaniem procesów.

Test rzeczywistych procesów Windows utworzył Minimal bez runtime dependencies
i bez instalacji pakietów, uzyskał najnowszy patch **3.11.15** przez uv
python install --upgrade 3.11 i utworzył lock. Następnie dodał Ruff, pytest,
pytest-cov i pre-commit, zainstalował pakiety, zainicjował Git i hook. Przy
dodawaniu użyto dokładnego 3.11.15 bez --upgrade. Przeszły pytest (1 test),
ruff check i ruff format --check; pin i ręczne ustawienia pozostały zachowane.

Test hosta VS Code aktywował rozszerzenie i potwierdził rejestrację obu poleceń.
Sprawdził rzeczywiste tworzenie i rozszerzanie o wszystkie moduły na Windows
oraz przez UNC w Ubuntu-22.04; sprawdził też realne URI Remote WSL i idempotencję.
Pierwsza próba UNC ujawniła blokadę VS Code security.allowedUNCHosts. Powtórzenie
przeszło po dopuszczeniu wyłącznie wsl.localhost w **odizolowanym profilu testowym**.
Nie zmieniono ustawień normalnego profilu użytkownika ani nie dodano automatycznego
wyłączania ochrony do rozszerzenia. Tymczasowy katalog WSL został usunięty po teście.

Dowody: [baseline](validation/baseline-result.json),
[procesy Windows](validation/windows-result.json), [log procesów](validation/runtime.log),
[host VS Code](validation/extension-host-result.json),
[WSL](validation/wsl-result.json), [tomllib](validation/tomllib-result.json).

## Ograniczenia i pozostałe blokery wydania

1. W Ubuntu-22.04 nie ma uv. Sprawdzono rzeczywistą ścieżkę wykrywania i odmowę
   instalacji: pipeline nie zapisał plików i nie użył Windows uv jako zastępstwa.
   Pełny provisioning Pythona/Poetry/pakietów w WSL pozostaje niewykonany. Instalacja
   brakującego narzędzia wymaga zgody w odpowiednim środowisku.
2. Nie wykonano pełnego przejścia przez wszystkie okna kreatorów ani rzeczywistego
   otwierania nowego okna projektu w teście end-to-end. Test hosta obejmuje
   aktywację i generator, a test procesów obejmuje rzeczywisty provisioner.
3. Nie instalowano ciężkich środowisk Data Science/ML/Bayesian ani pełnego
   Jupyter/Quarto. Ich generowane pliki i moduły sprawdzono, ale nie kompletne
   rozwiązywanie zależności ani wykonanie raportów. Nie sprawdzono minimalnego
   hosta VS Code 1.100.0; sprawdzono typy 1.100.0 i działanie na 1.149.0.
4. Nie utworzono ani nie zainstalowano VSIX. Weryfikacja zawartości paczki
   i przyszła publikacja pozostają na roadmapie. Nie ma skonfigurowanego remote.
5. Edycja rozpoznanych plików odmawia zapisu przy błędnej składni; cała operacja
   wielu plików i poleceń zewnętrznych nie jest transakcją z automatycznym rollback.
   Błąd pobierania lub instalacji może pozostawić projekt wymagający ponowienia setup.

## Odtwarzanie

Z katalogu repozytorium:

```powershell
npm ci
npm run verify
npm run test:runtime
npm run test:host
node tests/validate-generated.js
python tests/validate-toml.py .
```

Test runtime tworzy lokalne, ignorowane katalogi .runtime-tests i instaluje
pakiety tylko w swoich środowiskach testowych. Host korzysta z osobnego profilu
VS Code; test WSL wymaga dystrybucji Ubuntu-22.04. Logi i wyniki pozostają w
.runtime-tests, a migawki tej walidacji zapisano powyżej w docs/validation.

Decyzja: pozostawić lokalny commit i gałąź do przeglądu; nie nadawać tagu
stabilnego 0.8.1 i nie rozpoczynać funkcji v0.9 przed zamknięciem walidacji.
