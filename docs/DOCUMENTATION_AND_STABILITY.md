# Documentation and stability review

For the fresh Python 3.12 Bayesian Marketing qualification and configurable
template libraries, see [Template customization](TEMPLATE_CUSTOMIZATION.md).
The older results below remain historical evidence.

## Documentation completion (MS-09)

Dodano sześć generowanych przewodników: obsługa kreatora, Minimal, Data Science,
Machine Learning, Bayesian Marketing i Package. ML oraz Bayesian Marketing
otrzymują dodatkowo przewodnik Data Science. Istniejące przewodniki siedmiu
modułów, menedżerów, Pythona, VS Code i Git pozostają dobierane warunkowo.

Indeks zawiera linki do wybranych guides, a README prowadzi do indeksu.
Aktualizacja istniejącego projektu dodaje brakujące guides i zachowuje ręczne
zmiany. Regresja sprawdza generowanie i zachowanie notatek dla pięciu szablonów
oraz brak powtarzanych linków po dwukrotnym dodaniu modułu.

Kontrola renderowania obejmuje 25 par szablon/menedżer i wykrywa nierozwiązane
placeholdery. Przykłady z guides uruchomiono na Windows i WSL: analiza CSV
i Parquet, klasyfikator scikit-learn, próbkowanie PyMC oraz build/twine check.
Wszystkie osiem prób przeszło. Nie wykonywano uploadu TestPyPI ani PyPI.

## Stability work (MS-01)

- 68/68 regresji po zmianach dokumentacji.
- Data Science, ML, Bayesian Marketing i Package: rzeczywiste tworzenie,
  files only, Add Modules + Strict, instalacja, importy bibliotek, pytest,
  Ruff, mypy, hook Git, zachowanie ręcznych zmian i pinu na Windows/WSL.
- ML wymaga teraz PyCaret >=3.3.2,<4. Bez minimalnej wersji resolver wybierał
  stare wydania zależne od wycofanej dystrybucji sklearn. Nie obchodzono jej blokady.
- Wykryto ograniczenie Windows DLL loader przy bardzo długiej ścieżce projektu.
  Ponowiona próba ML w krótszym katalogu przeszła. Wskazówka jest w guide ML.
- Zbudowano lokalny VSIX z allowlisty źródeł paczki, bez katalogów testów i PM.
  Sprawdzono biblioteki runtime jsonc-parser, smol-toml i yaml oraz nowe guides.
- VSIX zainstalowano w odizolowanym profilu. Test hosta na plikach z paczki
  przeszedł na VS Code 1.149.0: pięć menedżerów, siedem modułów, ręczne JSONC,
  idempotencja, WSL UNC, Remote WSL URI, akceptacja i anulowanie QuickPick.

## Earlier GUI verification limits

MS-01 nie jest jeszcze oznaczony jako zakończony. Nie udało się potwierdzić
pełnego przebiegu wszystkich okien kreatora w obecnej sesji.

Narzędzie automatyzacji interfejsu nie startuje: "failed to write kernel assets"
(os error 3). Podjęto również alternatywną próbę w rzeczywistym hoście z Windows
UI Automation. Natywny wybór folderu zwrócił anulowanie; nie zaliczono tej próby
jako testu pełnego GUI. Regresje logiki kreatora i testy rzeczywistego QuickPick
nie zastępują tej kontroli.

Do ręcznego potwierdzenia: New Project → lokalizacja → szablon → Python version
→ Python manager → Project manager (pomijany dla Condy) → setup → capabilities
→ development tooling → nazwa; utworzenie i otwarcie nowego okna. Następnie
Add Modules, anulowanie wyboru i wpisanie własnej ścieżki interpretera.

Nie publikowano rozszerzenia i nie nadawano tagu stabilnego wydania. Nie
potwierdzono każdej ciężkiej biblioteki ze wszystkimi menedżerami; testy szablonów
wykonano reprezentatywnie z uv/uv, obok wcześniejszej macierzy menedżerów Minimal.

## Evidence

Aktualne dowody są w .runtime-tests: guides-final-verify.log, guide-examples.log,
guide-examples-result.json, stability-*-templates.json i logi ponowionych testów
ML, template-*-result.json, vsix-review.log, vsix-host.log oraz wizard-host.log.
Pierwsze nieudane próby pozostawiono jako historię; końcowe wyniki ML po poprawce
znajdują się w stability-windows-machine-learning-short.log i
stability-wsl-machine-learning-retry.log.

## Default capabilities validation

Sześć dodatkowych prób Data Science/ML/Bayesian Marketing z domyślnymi Jupyter,
Quarto i SQLAlchemy oraz późniejszym dodaniem Strict przeszło na Windows i WSL.
Sprawdzono także importy JupyterLab, ipykernel i SQLAlchemy. W razie braku CLI
Quarto wybierane jest Create files only, bez jego instalowania. Poprawiono
formatowanie przykładu SQLAlchemy w Markdown wymagane przez Ruff.
Logi: stability-*-defaults-final.json i stability-*-defaults-final.log.

Źródła rozpoznania zależności ML:
- https://pypi.org/pypi/pycaret/json
- https://github.com/scikit-learn/sklearn-pypi-package

## Manual GUI observation — 6 December 2026

Użytkownik utworzył Minimal z uv/uv i profilem Standard w Windows.
Python 3.11.15, uv lock --check, pytest (1 passed), Ruff lint i format check
(13 files) przeszły. Przy pierwszym otwarciu wystąpił dymek o interpreterze.
Log Python potwierdził następnie aktywne .venv/Scripts/python.exe i 3.11.15.
Po Developer: Reload Window użytkownik potwierdził brak ponownego dymka.
To wskazówka dotycząca startu/wykrywania środowiska, nie dowód usunięcia przyczyny.
Pełna walidacja Add Modules w GUI i wyjaśnienie ostrzeżenia pozostają otwarte.
## Ruff GUI discovery fix

GUI log showed Ruff 2026.98.0 attempting to spawn the .venv directory from
python.defaultInterpreterPath, even after Python selected the correct executable.
The generated Ruff settings now explicitly select the project Python file using
ruff.interpreter. Current project settings were merged without overwriting manual
values. Ruff CLI 0.17.6 worked before the change. 70/70 regressions pass; the
regression covers five managers on Windows and WSL. GUI confirmation after
reloading remains required; no claim is made that the earlier Python popup is fixed.

The missing mypy.md editor was a restored tab at the old flat guide location.
The guide exists at docs/guides/development/mypy.md and was opened there.

Po poprawce Ruff b5284fd użytkownik potwierdził, że po Reload Window ostrzeżenia
nie wróciły. Nadal do potwierdzenia: pierwszy start całkiem nowego projektu
utworzonego poprawioną wersją, bez korzystania z wcześniej wykrytego środowiska.

## MS-01 closed — 6 December 2026

Użytkownik potwierdził pierwszy start całkiem nowego projektu Minimal uv/uv
z profilem Standard po poprawce Ruff: bez dymków interpretera i Ruff, bez
przeładowania okna. Wcześniejszy ręczny test Add Modules mypy/pytest/lock przeszedł.
MS-01 został zakończony. Wcześniejsze opisy nieudanej automatyzacji i oczekującej
kontroli są zapisem chronologicznym, a nie aktualnym statusem etapu.

Walidacja ręczna dotyczy Windows Minimal uv/uv. Pełna przekrojowa walidacja GUI
WSL i pozostałych konfiguracji przed wydaniem pozostaje w MS-04. Nie publikowano
rozszerzenia i nie nadano stabilnego tagu.
