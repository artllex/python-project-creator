# Beginner guides and code cleanup — MS-11

Stan: 6 grudnia 2026. Uzgodniony zakres wdrożony i zweryfikowany lokalnie.
Repozytorium pozostaje w C:\CODE\temp\ChatGPT\python-project-creator-v13\python-project-creator-v13.
Punkt odniesienia: b8df44b, gałąź feat/ms02-capabilities. Nie publikowano wydania.

## Guides for beginners

Przejrzano i uzupełniono wszystkie bieżące przewodniki narzędzi, modułów i
szablonów. Zasoby obejmują 27 plików Markdown; wariant uv-python korzysta
z tego samego przewodnika Python z treścią zależną od dostawcy.

- Cel narzędzia, pliki projektu, miejsce wpisania polecenia, pierwszy przykład,
  oczekiwany wynik oraz najczęstsze problemy są wyjaśnione prostym językiem.
- HTTP i SMTP mają wykonywalne przykłady bez sieci i bez wysyłania wiadomości.
  SMTP opisuje także zmienne, TLS i świadome uruchomienie rzeczywistej wysyłki.
- REST rozróżnia terminal serwera i klienta, uruchomienie, zatrzymanie i błędy
  połączenia. Spark Connect wymaga rzeczywistego serwera i pokazuje składnię
  PowerShell/WSL. PySpark Local rozróżnia wynik, ostrzeżenia i błędy.
- GitHub Actions wyjaśnia pierwszy run, lokalizację wyników i interpretację
  nieudanego kroku. Nie wymaga remote do utworzenia pliku, ale wykonanie na
  GitHub wymaga właściwego repozytorium i polityki dostępu.
- Menedżery wyjaśniają środowisko, biblioteki i lock. VS Code guide pokazuje
  pełną ścieżkę programu, gdy instalacja bezpośrednia nie zmieniła PATH.
  Conda rozróżnia specyfikację środowiska i metadane Python w pyproject.toml.
- Nagłówki guides są angielskie. Markdown pozostaje prosty w surowym edytorze.
  README.pl.md zachowuje polski opis i polskie nagłówki; nazwy poleceń odpowiadają
  obecnemu interfejsowi angielskiemu. Zasady zapisano w BEGINNER_GUIDE_STANDARD.md.

## Safe refresh

Dodano polecenie Python Project Creator: Refresh Project Guides. Odświeża
dokumentację bez instalacji bibliotek, zmiany Pythona i kodu aplikacji.
Ten sam mechanizm działa podczas Add Modules.

Własność generowanej treści zapisuje .vscode/.python-project-creator-guides.json,
bez widocznych hashy w guides i bez kolejnego pliku w root. Aktualizowane są
znane, niezmienione wersje. Ręczne notatki oraz nieznane starsze warianty pozostają
zachowane; polecenie wypisuje zachowane ścieżki w Output. Pierwsza aktualizacja
starszego projektu wymaga dokładnego dopasowania do dostarczonego baseline.
Różnica LF/CRLF sama w sobie nie oznacza ręcznej zmiany. Niepoprawne metadane
zatrzymują plan przed zapisem. Konflikty starego/pogrupowanego układu są chronione.

Nie da się bezpiecznie uznać każdej starej instrukcji bez metadanych za własność
kreatora. Takie pliki mogą wymagać ręcznego porównania; nie są nadpisywane przez
heurystyczne usuwanie notatek użytkownika.

## Code organization

- moduleCatalog: wspólne identyfikatory, prezentacja guides, grupy capabilities,
  deklaracje zasobów i reguły wykrywania. Definicje zależności pozostają w JSON.
- guideCatalog: jedna definicja ścieżek i kategorii. Migracja dawnych plików
  jest oddzielona od bieżącego odświeżania i ochrony własności treści.
- Wykrywanie capabilities korzysta z zależności, konfiguracji workflow i znanych
  plików/funkcji, zamiast uznawać sam guide za dowód istnienia funkcji.
  Obsługiwane są także własne nazwy workflow YAML. Adopcja pozostaje ostrożna:
  nie wykonuje plików Python i wymaga przeglądu rozpoznanej konfiguracji.
- Wydzielono pyprojectConfig, vscodeConfig, projectDependencies i ciWorkflow.
  render zachowuje dotychczasowe eksporty, ograniczając zmianę wywołań.
- interpreterBackends oddziela API nowoczesne i starsze, a interpreterPolicy
  wspólnie rozpoznaje własne ścieżki. Zdarzenia zaufania i kolejkowanie pozostają
  w projectInterpreter. Ręczny wybór jest chroniony, a wymuszenie nadal jawne.
- Testy menedżerów współdzielą przygotowanie narzędzi i istniejący harness.
  Macierz dokumentacji może pomijać ciężkie pakiety Spark przez PPC_SPARK=none.
- Roadmap ma jeden aktualny stan, bez sprzecznych historycznych procentów.
  MS-08 i MS-09 zachowują historię; niniejsze rozszerzenie to MS-11.

Zachowano sprawdzone edytory TOML/JSONC/YAML i planowanie zapisów. Nie zastąpiono
ich krótszymi parserami, które mogłyby gubić ręczną konfigurację. Rozdzielanie
odpowiedzialności ma ułatwiać zmiany, nie minimalizować liczbę znaków za wszelką cenę.

## Performance

Conda odpytuje metadane maksymalnie trzema procesami naraz. Wyniki są stosowane
w kolejności wymagań; istniejące ograniczenia i zgoda na PyPI nadal obowiązują.
Po błędzie oczekuje na już uruchomione zapytania, zanim zgłosi niepowodzenie.
Instalacja pakietów i zapis konfiguracji pozostają uporządkowane sekwencyjnie.

Końcowy pomiar Windows, po zakończeniu macierzy instalacji: sześć tych samych
pakietów, wspólna rozgrzana pamięć podręczna, kolejność prób 1/3/3/1/1/3.
Mediana: 4.885 s kolejno i 2.712 s przy trzech procesach,
czyli 44.5% mniej czasu dla tego etapu. Nie jest to pomiar
zimnego cache ani procent przyspieszenia całego tworzenia projektu. Wcześniejszy
pomiar podczas innych zadań dawał inne czasy; raport opiera się na końcowej próbie.
Powtarzalny skrypt: tests/conda-search.benchmark.js.

## Validation

- npm run verify: 87/87, w tym 9 nowych regresji. Dodatkowo wzmocniony test
  rzeczywistego inwentarza zasobów i odświeżania: 6/6.
- TypeScript z oficjalnymi typami i format: PASS. out odbudowane ze źródeł.
- Dziesięć świeżych projektów Minimal i dodanie modułów: uv, Poetry, PDM,
  Hatch i Conda na Windows oraz Ubuntu-22.04. pytest, Ruff lint/format, mypy,
  pin Pythona oraz faktyczny kod z guides HTTP/SMTP: PASS.
- W tej macierzy pominięto Spark, aby sprawdzić zmienione guides i menedżery
  bez powtarzania rozwiązywania ciężkich pakietów. Nie jest to ponowna walidacja
  wszystkich wcześniejszych par Python provider/project manager.
- Osiem aktualnych przykładów guides w uprzednio przygotowanych środowiskach:
  Data Science, ML, Bayesian Marketing i Package na Windows/WSL: PASS.
  Budowanie i twine check wykonano lokalnie; niczego nie wysłano do indeksu.
- Rzeczywisty host VS Code 1.149.0: aktywacja, polecenia, akceptacja/anulowanie
  QuickPick, generowanie dla pięciu menedżerów, wszystkie zgodne moduły,
  ręczne JSONC, idempotencja, WSL UNC i Remote WSL URI: PASS.
- Natywne GUI z Python Environments włączonym: Restricted → Trusted,
  właściwe .venv, brak dymka o nieprawidłowym interpreterze: PASS.
  Informacyjne komunikaty podczas wykrywania środowisk mogą nadal występować.
- VSIX: kontrola zasobów i brak danych PM/testów/zależności deweloperskich.
  Ostateczny pakiet jest lokalnym kandydatem do przeglądu.

Dowody w .runtime-tests: cleanup2-verify.log, cleanup2-format-check.log,
cleanup2-ms02-*-windows.log, cleanup2-ms02-*-wsl.log,
cleanup2-template-examples.log, cleanup2-host.log, cleanup2-trust-ui.log,
trust-ui-cleanup2-observation.json, conda-search-benchmark-windows.json,
cleanup2-package.log i cleanup2-validation.json.

## Remaining release work

Nie oznaczono całości rozszerzenia jako stabilnego wydania. MS-04 nadal obejmuje
pełną macierz GUI, wykonanie hosted GitHub Actions, kwalifikację ciężkich
szablonów i PySpark Local WSL z Javą oraz przygotowanie publikacji/lokalizacji.
Zewnętrzne SMTP, chmurowy Spark i płatne compute nie były używane. Nie instalowano
sterowników baz danych. Obsługa SSH/chmur i integracja układu PM nie należą do
tego etapu. Katalogu projektu nie przeniesiono.

## Try it after returning

Uruchom aktualny Extension Development Host albo zainstaluj lokalny review VSIX
w profilu testowym. W istniejącym projekcie otwórz paletę poleceń i uruchom
Python Project Creator: Refresh Project Guides. Sprawdź docs/guides/README.md
oraz Output → Python Project Creator, gdzie będą ścieżki zachowanych notatek.
Nie musisz tworzyć nowego projektu ani ponownie instalować bibliotek.
