# Code cleanup review

Data: 2026-12-05. Punkt odniesienia: commit f079168, gałąź fix/v0.8.1-stability.
Repozytorium: C:\CODE\temp\ChatGPT\python-project-creator-v13\python-project-creator-v13.

## Decision

Zalecane są małe, etapowe zmiany. Zachowujemy wspólny pipeline New Project / Add Modules
oraz obecne funkcje. Nie przepisujemy rozszerzenia i nie zmieniamy lokalizacji projektu.
Ten dokument jest planem: implementacja nie została zmieniona.

Największą korzyść przyniesie uporządkowanie reguł menedżerów, wykonywania poleceń,
aktualizacji istniejących plików i testowania interfejsu. Samo zmniejszenie liczby
plików lub linii nie jest celem.

## Evidence and limits

- 49 plików TypeScript, około 7,4 tys. linii, w tym obszerne treści przewodników.
- Drzewo Git było czyste na początku audytu.
- Analiza statycznych importów lokalnych w skompilowanym out nie wykazała cykli.
  Nie obejmuje to dowolnych importów dynamicznych ani kompletnego grafu zależności npm.
- Dodatkowa kontrola TypeScript z noUnusedLocals i noUnusedParameters wskazała
  cztery nieużywane elementy. Aktualna konfiguracja nie włącza tych opcji.
- Sprawdzono źródła, renderowanie, aktualizowanie projektów, polecenia procesów,
  konfigurację kompilacji i testów oraz istniejące raporty walidacji.
- Nie uruchamiano ponownie instalacji projektów, pełnej macierzy menedżerów ani
  testów GUI. Wyniki starszych raportów nie są wynikami tego audytu.
- Nie wykonano pomiarów czasu. Propozycje wydajnościowe poniżej odróżniają
  potwierdzone zbędne wywołania od hipotez wymagających pomiaru.

## Remove unused code

Priorytet: P2. Ryzyko: niskie, po sprawdzeniu zależności pomocniczych.

Potwierdzone przez dodatkową kontrolę TypeScript:

- guideContent.ts:242 — prywatna funkcja renderUvGuide.
- pythonManagerWizard.ts:5 — import isInterpreterPath.
- pythonManagerWizard.ts:10 — parametr last. Przed usunięciem rozstrzygnąć, czy
  zamiast tego powinien przywracać ostatni wybór; obecnie go nie wykorzystuje.
- quartoRuntime.ts:2 — import homedir.

Dodatkowo wyszukiwanie odwołań w src i tests wykazało kandydatów do usunięcia:

- poetryEnvironment.ts:18 — ensurePoetryAvailable. Obecny pipeline korzysta
  z ensureTool. Usunąć także wyłącznie prywatne helpery starej ścieżki instalacji,
  zachowując tworzenie środowiska Poetry i weryfikację jego Pythona.
- moduleLifecycle.ts:7 — installPreCommitHook. Instalacja hooka ma aktualną
  ścieżkę w projectProvisioner. Po potwierdzeniu braku innych obowiązków usunąć plik.
- projectStructure.ts:7 — pole Entry.location i jego wartości. Generator nie
  wykorzystuje już opisu powodów trzymania plików w root.
- render.ts:335 — opcjonalna gałąź renderPreCommitConfig bez target jest używana
  przez test, podczas gdy oba wywołania produkcyjne przekazują target. Ujednolicić
  kontrakt i testy, zamiast utrzymywać drugi wariant wyłącznie dla testu.

Nie usuwać przewodników, raportów dowodowych ani kodu ochrony ręcznych zmian
tylko dlatego, że zwiększają objętość projektu.

## Organize responsibilities

Priorytet: P2. Ryzyko: średnie.

managerPolicy.ts już zawiera wspólne nazwy i prefiksy poleceń. Rozszerzyć tę
warstwę o deklaratywne dane menedżerów: role, zgodność, lokalizację środowiska,
pliki lock i konfiguracji oraz polecenia pokazywane w dokumentacji. Utrzymać
jedną regułę, że Conda zarządza obiema rolami.

Obecnie wiedza o menedżerach jest rozproszona między wizard.ts,
pythonManagerWizard.ts, pythonProviders.ts, projectAdoption.ts, tooling.ts,
render.ts i managerGuideContent.ts. Nie wszystko powinno stać się jedną tabelą:
instalacja konkretnego menedżera wymaga własnego kodu. Wspólne dane i reguły
powinny mieć jedno źródło, a różne operacje własne niewielkie implementacje.

ProjectOptions łączy wybory użytkownika z informacjami ustalonymi w trakcie pracy.
projectProvisioner.ts:68 zmienia przekazany obiekt. Rozdzielić wejście kreatora
od rozstrzygniętego planu i lokalizacji wykrytych narzędzi. Domyślne wartości
starego manifestu ustalać raz przy jego odczycie, zachowując zgodność wstecz.
PythonRuntime nie powinien wymagać uvExecutable ustawianego na pusty string
dla providerów innych niż uv.

Nie tworzyć rozbudowanego systemu wtyczek. Wystarczą typowane dane, kilka
funkcji i jasno określone odpowiedzialności.

## Simplify the wizard and process execution

Priorytet: P2; obsługa anulowania i błędów: P1. Ryzyko: średnie lub wysokie.

pythonManagerWizard.ts otrzymuje opcjonalny project manager, mimo że aktualny
kreator wybiera go później i przekazuje undefined (wizard.ts:112). Picker zwraca
więc tymczasowy manager uv, a następnie kreator ustala właściwy wybór.
Zwracać wyłącznie provider i opcjonalną ścieżkę. Regułę pomijania drugiego pytania
dla Condy utrzymać w jednym miejscu. Existing Python ma pozostać pierwszą opcją.

tooling.ts ma już runTarget. Ujednolicić jego użycie tam, gdzie Windows i WSL
wykonują tę samą operację. Oddzielić argumenty konkretnego menedżera od transportu
polecenia. Zachować osobne skrypty WSL tam, gdzie faktycznie są potrzebne.

processRunner.ts wymaga wyraźnego rozróżnienia: brak programu, nieudane polecenie,
anulowanie, przekroczenie czasu i nieprawidłowy wynik. Obecne child.kill()
dotyczy bezpośrednio uruchomionego procesu; zakończenie jego potomków, szczególnie
wewnątrz WSL, wymaga osobnego sprawdzenia. Bufory stdout/stderr rosną bez limitu.
Rozważyć ograniczony bufor diagnostyczny, z osobnym trybem pełnego wyniku dla
poleceń odczytujących JSON lub snapshot. Nie obcinać takich danych po cichu.

Krótkie sprawdzenia dostępności mogą otrzymać limit czasu. Instalacje potrzebują
innej polityki; nie dodawać jednego krótkiego limitu do wszystkich operacji.
Anulowania i błędu sieci nie wolno interpretować jako braku narzędzia lub pakietu.

projectInterpreter.ts:46–50 zapisuje komunikat o wyborze nawet wtedy, gdy
opcjonalne API environments nie istnieje i wywołanie nie nastąpiło. Rozdzielić
wynik sprawdzenia od faktycznej zmiany. Sama obecność pliku interpretera nie
potwierdza jego poprawności. Zachować ręcznie wybrany działający interpreter.
Nie wyłączać ostrzeżeń Pythona i nie edytować prywatnych cache VS Code.

## Make updates easier to reason about

Priorytet: P1. Ryzyko: wysokie; realizować po uporządkowaniu testów.

projectUpdater.ts:51–68 planuje część zmian, po czym zapisuje pyproject, moduły,
gitignore, ustawienia, manifest i dokumentację kolejno. Późniejszy błąd może
pozostawić część zmian już zapisaną.

Rozwinąć istniejące planowanie do listy zmian plikowych: odczyt, walidacja,
wyliczenie treści, sprawdzenie konfliktów, następnie zapis tylko różnic.
Plan powinien być współdzielony przez New Project i Add Modules w zakresie,
w którym ich operacje są wspólne. Zachować staging nowego projektu.

Ręczne wpisy pozostają nadrzędne. Uszkodzone TOML, JSONC lub YAML zatrzymują
odpowiednie zmiany. Nie zastępować edycji zachowującej komentarze pełnym
parse/stringify. Backup lub wycofanie zmienionych plików rozważyć oddzielnie;
nie obiecywać transakcyjności instalatorów i całego środowiska.

tomlDocument.ts:75 waliduje i tokenizuje dokument przy kolejnych operacjach.
Docelowo jedna instancja dokumentu lub plan edycji na operację może ograniczyć
powtarzanie pracy. To późniejsza optymalizacja, wymagająca zachowania wszystkich
regresji dotyczących komentarzy, cytowania, extras, wersji i obcych sekcji.

## Shorten rendering code

Priorytet: P2. Ryzyko: średnie.

render.ts:127–155 tworzy wariant Poetry i przekształca go przez replace do
konfiguracji innych menedżerów. Zastąpić to jawnym składaniem wspólnej części
PEP 621 oraz części właściwej dla backendu. Dotyczy tworzenia nowych plików;
aktualizacja istniejącego TOML musi nadal zachowywać ręczne zmiany.

guideContent.ts:153 renderuje przewodnik Poetry i dostosowuje jego tekst do
innego menedżera. README i opis struktury także podmieniają prefiksy poleceń.
Przekazywać gotowe polecenia z jednej warstwy danych, zamiast przerabiać prozę.

guideContent.ts ma około 570 linii, render.ts 406. Duża część pierwszego pliku
to potrzebne instrukcje. Dłuższe treści można przenieść do zasobów Markdown
z kilkoma jawnymi placeholderami; krótkie warianty zachować przy kodzie.
Nie budować własnego rozbudowanego języka szablonów.

Zachować ustaloną postać README: proste źródło Markdown, linkowane nazwy plików,
opisy tylko istniejących elementów, nagłówki angielskie, Project guides i Project
structure pod Documentation, odstępy oraz ochronę ręcznie edytowanych treści.
Materiały PL mają w całości polskie nagłówki zgodnie z osobną regułą wersji PL.

## Improve tests and development consistency

Priorytet: P2. Ryzyko: średnie.

tests/managers.test.js:69–86 adaptuje createQuickPick do wcześniejszych atrap
showQuickPick/showInputBox. Sprawdza w ten sposób dodatkową warstwę zgodności
testu, która nie odpowiada wprost faktycznej obsłudze pickera.

Zastąpić ją niewielkim sterownikiem zdarzeń: wpisanie ścieżki, Enter, Browse,
Escape i błąd walidacji. Wspólne atrapy URI/filesystemu wydzielić do tests/helpers,
z izolowanym stanem. Ograniczyć kopiowanie całych nagłówków testów i globalne
podmienianie ładowania modułów. Zachować niezależne testy rzeczywistego hosta.

Podzielić duży managers.test.js według zachowania: polityka zgodności,
generowanie i aktualizacja, picker, wykonanie poleceń, interpreter.
Nie dodawać testów wyłącznie po to, aby odwzorowywały wewnętrzny podział funkcji.

Ujednolicić formatowanie i końce linii przy pomocy przypiętego narzędzia
developerskiego i .editorconfig. Formatowanie jako osobny commit, bez zmian
logiki. Po usunięciu wskazanych pozostałości włączyć kontrolę nieużywanego kodu.

package.json uruchamia w verify sprawdzenie TypeScript, a potem test ponownie
kompiluje źródła. Można kompilować raz w verify i zachować samodzielny check.
out jest ignorowany, ale część plików pozostaje śledzona w Git: ustalić jeden
powtarzalny sposób budowania i usuwania starych wyników po zmianach nazw.
Nie usuwać teraz wszystkich artefaktów bez sprawdzenia sposobu dystrybucji.

Oddzielić aktualne instrukcje od historycznych raportów. Dawne raporty pozostają
dowodami swojej wersji, z czytelnym punktem odniesienia; nie aktualizować ich tak,
jakby stare testy przeprowadzono ponownie.

## Speed up measured bottlenecks

Priorytet: P3, poza zbędnymi wywołaniami możliwymi do usunięcia wcześniej.

Potwierdzone powtórzenia:

- projectStructure.ts:67–68 robi uriExists, a następnie drugi stat tego samego
  istniejącego elementu. Wystarczy jeden stat z obsługą braku pliku.
- condaEnvironment.ts:235–243 oraz 275–283 zapisuje PYTHONNOUSERSITE=1 dwukrotnie
  przy instalacji pakietów. Zachować ustawienie przed pip i pojedynczy zapis
  również dla files only; nie usuwać bezwarunkowo pierwszego wywołania.

Do zmierzenia:

- Conda wykonuje osobne conda search dla nowych wymagań. Zmierzyć liczbę wywołań
  i czas przy Data Science/ML. Dopiero potem rozważyć ograniczoną równoległość
  lub cache z właściwym kluczem środowiska, kanału i pełnego wymagania.
- Powtórne generowanie opisu struktury przed i po instalacji: końcowe odświeżenie
  jest potrzebne, bo narzędzia tworzą nowe pliki. Sprawdzić, które wcześniejsze
  odczyty lub zapisy można pominąć bez utraty aktualności i ochrony README.
- Powtórne parsowanie TOML i odczyty filesystemu, szczególnie dla WSL.

Najpierw pomiar czasu etapów i liczby procesów, potem zmiana. Nie wykonywać
równolegle instalatorów modyfikujących to samo środowisko lub lockfile.

## Implementation sequence

1. Usunąć potwierdzone pozostałości; ujednolicić format w osobnym commicie.
2. Uporządkować helpery testowe i zdarzenia pickera, zachowując obecne zachowania.
3. Rozszerzyć managerPolicy o wspólne dane/reguły; uprościć kontrakt kreatora
   i rozdzielić jego wejście od rozstrzygniętego kontekstu wykonania.
4. Ujednolicić polecenia i błędy Windows/WSL oraz wyniki wyboru interpretera.
5. Rozwinąć planowanie i walidację zmian plikowych przed zapisem.
6. Uprościć generowanie konfiguracji i przewodników; usunąć podmiany prozy.
7. Wprowadzić pomiary i usunąć potwierdzone wąskie gardła.

Każdy etap ma mały diff i osobny commit. Unikać jednoczesnego przenoszenia
plików, zmiany formatowania i zmiany zachowania.

## Acceptance

- Bez zmian wybranych funkcji, kolejności pytań i reguł zgodności.
- Minor rozstrzyga najnowszy patch przy tworzeniu; Add Modules zachowuje
  pythonResolved. Existing Python, Conda i ścieżki ze spacjami pozostają obsługiwane.
- Ręczne TOML/JSONC/YAML/README i przewodniki zachowane; idempotencja;
  niepoprawne dokumenty zatrzymują zapis. Działają install i files only.
- Krótkie testy właściwe dla zmiany po etapie logicznym, a nie po każdej edycji.
  Pełna macierz Windows/WSL po zakończeniu zmian przekrojowych, przed scaleniem.
- Picker i interpreter dodatkowo w rzeczywistym VS Code. Testy poleceń
  i wcześniejsze 42 scenariusze nie zastępują prób interfejsu.
- Zmierzone efekty wydajnościowe z podanym scenariuszem; bez deklarowania
  przyspieszenia na podstawie samego skrócenia kodu.

Publikacja, zmiana układu PM, nowe sterowniki i nowe capabilities pozostają
osobnymi kamieniami milowymi. Ten plan nie rozpoczyna ich implementacji.
