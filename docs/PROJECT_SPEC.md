# Python Project Creator — specyfikacja projektu

Zatwierdzony brief przekazania pracy z 4 grudnia 2026. Jest specyfikacją docelową;
opisy historycznego audytu i kandydata są informacją przekazaną przez użytkownika.
Aktualne dowody, ograniczenia i wyniki są w [raporcie stabilizacji](STABILITY_REPORT.md).
Plan dalszych wersji: [ROADMAP.md](ROADMAP.md).

## Lokalizacja i ciągłość

- Katalog: C:\CODE\temp\ChatGPT\python-project-creator-v13\python-project-creator-v13 (bez przenoszenia).
- PM: zatwierdzony w tym katalogu, UUID 267edc74-3496-441a-b398-c810bc31b359.
- Baseline Git: main oraz tag v0.8.0, commit 6d5b897c96428f4cac6e3ffd34d6a19686886052.
- Stabilizacja: fix/v0.8.1-stability; bez zdalnej publikacji i bez tagu wydania stabilnego.
- Osobny projekt Artllex/template-python w WSL nie jest repozytorium rozszerzenia.

## Python and project managers

Późniejsze decyzje użytkownika zastępują pierwotny wymóg stałej pary uv/Poetry.
Kreator wybiera Project manager (uv/Poetry/PDM/Hatch/Conda) i Python manager
(ta sama piątka lub Existing Python). Conda obejmuje obie role. Nazwa projektu
jest ostatnim krokiem; propozycja python-project-TEMPLATE-NN uwzględnia
istniejące projekty. Aktualna kolejność dziewięciu kroków i zachowanie instalacji
są w USER_GUIDE.md oraz docs/guides w generowanych projektach.

Przewodniki odpowiadają faktycznie wybranym narzędziom; Poetry nie jest wymagane
w projekcie innego menedżera. Add Modules zachowuje dostawcę, pełną ścieżkę
interpretera i dokładny patch. Nowe menedżery używają tego samego pipeline.
Szczegóły: [wybory kreatora](guides/project-manager.md),
[Python](guides/python-managers.md), [walidacja](MANAGER_VALIDATION.md).

## MS-02 capabilities

GitHub Actions, PySpark Local / Spark Connect Client, REST API, HTTP client and
SMTP are implemented through the shared New Project/Add Modules pipeline.
Rules, generated files, guides and validation: [MS02_MODULES.md](MS02_MODULES.md).
The immutable handoff brief below describes the original agreed roadmap.

## Database scope decision — 7 December 2026

MS-06 is closed with a documentation-only scope. SQLAlchemy remains a capability;
database-specific Python drivers are added by the user through the selected
project manager. Do not implement a comprehensive database catalog, automatic
driver/system-component installation, database-server setup or credentials step.
Provide beginner instructions, a SQLite example, a few manager-specific driver
examples, and a clear separation of driver loading from a real connection test.
Concrete future integrations may be proposed separately when justified; MS-13
is an assessment, not an implementation commitment. This decision supersedes
earlier proposals for a full database/driver picker.

## Pełny przekazany brief

Continuing from [Tworzenie projektu w WSL](chatgpt-conversation://6a6e5266-2cf0-83eb-a215-86d14a19448d): Przejmij całą pracę nad Python Project Creator. Użytkownik ponawia handoff i wymaga pełnej ciągłości. Pracuj bezpośrednio w C:\CODE\temp\ChatGPT\python-project-creator-v13\python-project-creator-v13, nie przenoś katalogu. Poniższy brief jest samodzielną specyfikacją. Zapisz ją w docs/PROJECT_SPEC.md i docs/ROADMAP.md po zabezpieczeniu baseline Git.
CEL: rozszerzenie VS Code TypeScript, dwa polecenia New Project i Add Modules to Current Project. Tworzy odtwarzalne projekty Python Windows/WSL i umożliwia późniejsze dodawanie wszystkich modułów bez utraty ręcznej konfiguracji. Kreator: lokalizacja, nazwa, szablon, Python, setup (Git/install/open new window), capabilities, development tooling jako ostatnia sekcja. WSL UNC i vscode-remote mapować poprawnie, polecenia uruchamiać w odpowiednim środowisku. Wspólny pipeline obu poleceń. Brak narzędzi wykrywać warunkowo, instalacja tylko za zgodą. Nie instalować sterowników DB ani pyodbc. Minimal bez runtime deps. Nie hardcodować autora.
PYTHON: uv python install --upgrade 3.11 dla minor (latest patch), dokładna wersja bez --upgrade. 3.11 jako przykład domyślny, nie konkretne 3.11.8. Pełna ścieżka interpretera, .python-version dokładna wersja, requires-python zakres minor. Poetry .venv przez poetry config virtualenvs.in-project true --local i poetry env use pełnej ścieżki, lock, opcjonalne install, weryfikacja wersji. Brak uv -> Install/Cancel, brak Poetry -> uv tool install poetry/Cancel. Przy dodawaniu modułów zachować pythonResolved, nie podnosić patcha. Otwieranie vscode.openFolder forceNewWindow przed oczekiwaniem na komunikat. Logowanie akcji. Windows i WSL niezależnie.
ARCHITEKTURA: szablony domenowe, capabilities i dev tooling niezależne. Templates Minimal, Data Science (pandas/numpy/scipy/pyarrow/openpyxl/matplotlib/seaborn/plotly/statsmodels; data/raw/interim/processed), ML extends DS + scikit-learn/xgboost/lightgbm/catboost/optuna/shap/pycaret, Bayesian Marketing extends DS + pymc/pymc-marketing/arviz, Package build/twine, wewnętrzny base. DS/ML/Bayesian domyślnie Jupyter/Quarto/SQLAlchemy odznaczalne. Moduły: Jupyter jupyterlab/ipykernel notebooks; Quarto wymaga Jupyter, _quarto.yml, reports/index.qmd, gitignore, QUARTO_PYTHON, brak CLI Install/Create files only/Cancel; SQLAlchemy bez DB driverów; Ruff lint/format; pytest+pytest-cov smoke test; mypy warunkowe stubs; pre-commit wymaga Ruff, hook tylko gdy Git i zainstalowane pakiety, zaproponuj Git jeśli brak. Quick Ruff, Standard Ruff+pytest+precommit, Strict +mypy, Custom multi-select. Git wykrywać warunkowo, brak Install/Continue without Git/Cancel. Zbiorcza propozycja instalacji rekomendowanych rozszerzeń Python/Ruff/Jupyter/Quarto i .vscode/extensions.json. Node/npm tylko development.
ADD MODULES: multi-select brakujących modułów, automatyczne zależności, install lub files only, Git/Quarto/extensions zależnie od wyboru, idempotencja, ręczne wpisy mają pierwszeństwo. Manifest .python-project-creator.json schemaVersion 1: projectName, packageName, templateId/templateLabel, profile, modules, pythonRequested/pythonResolved. Adopcja istniejącego kompatybilnego PEP621 projektu ([project] dependencies + [dependency-groups] dev) za zgodą. Każda nowa funkcja ma praktyczny przewodnik Markdown w docs/guides, zawsze poetry.md, uv-python.md, vscode.md, git.md warunkowo, przewodniki modułowe jupyter/quarto/sqlalchemy/ruff/pytest/mypy/pre-commit, indeks i link w README; zachowaj ręcznie zmienione pliki.
HISTORIA: /home/arkad/projects/template-python (GitHub Artllex/template-python) to osobny pierwotny szablon, NIE rozszerzenie. v0.2 uv/Poetry/Windows/WSL, v0.2.1 open folder fix, v0.2.2 Bayesian, v0.3 Quarto, v0.4 Git/extensions/SQLAlchemy, v0.4.1 Minimal i Python 3.11, v0.5 moduły/profile/manifest, v0.6 kolejność/adopcja, v0.6.1 latest patch potwierdzony przez użytkownika, v0.7 refaktor projectProvisioner/moduleAdditionWizard/projectAdoption/moduleDetection/moduleGraph/provisioningPolicy/pythonRequest/tomlDocument/workspaceFs/processOutput, v0.8 dokumentacja. Archiwum python-project-creator-v13.zip to v0.8.0. Nie znaleziono repo GitHub rozszerzenia. Nie publikuj bez zgody.
AUDYT lokalny: 123 pliki identyczne SHA256 z python-project-creator-v13.zip i PythonProjectCreator-0.8.0-Restored.zip. 34 TS/34 JS/34 mapy, 6 templates z base, 7 modułów, VS Code ^1.100.0, out/extension.js. Brak .git, npm devDeps i package-lock. 9/9 testów prebuilt Node, nie pełna kompilacja. Node 24.22.2 npm 11.19.1 Git 2.52.0 uv 0.12.1 Poetry 2.2.1 Quarto 1.8.26 Python 3.13.17. WSL E_ACCESSDENIED podczas audytu. Lokalna kopia była niezmienionym v0.8.0.
ZATWIERDZONA STABILIZACJA v0.8.1: lokalny Git main baseline commit/tag v0.8.0, branch fix/v0.8.1-stability. Napraw tomlDocument.ts (gubi single quotes, bierze cytaty w komentarzach za deps; zachowaj komentarze, wersje/extras, obce sekcje, fail closed); workspaceFs.ts JSON.parse zwraca {} dla JSONC, utrata ręcznych ustawień; zachowaj komentarze i trailing commas, fail closed; Workspace Trust przed wykonaniem poleceń, popraw manifest; projectUpdater.ts updateVscodeFiles wywołanie 3 argumenty vs deklaracja 4 (nieużywany); platform.ts odrzuca vscode-remote WSL, popraw routing; moduleDetection.ts normalizacja nazw PEP508 z wersjami/extras; projectAdoption.ts pełna walidacja znanych modułów/profilu/wersji/spójności; lockfile, README 0.8.1, usuń hardcoded autora. Dodaj regresje, idempotencję, test tworzenia i rozszerzania, zachowanie ręcznych zmian. Preferuj sprawdzone biblioteki i strukturalną edycję, nie kruche parsery. npm ci/verify z oficjalnymi typami, out zgodny ze źródłami, E2E Windows/WSL jeśli możliwe. Commit i przegląd diff, pozostaw branch do przeglądu, nie nazywaj stabilnym jeśli blokery.
KANDYDAT: wcześniejszy ChatGPT po nieudanym handoff wykonał poprawki na odrębnej kopii, NIE na dysku użytkownika. Artefakty python-project-creator-0.8.1-candidate.zip (file_000000001ddc821082fb617a064c4977), python-project-creator-0.8.1.bundle (file_0000000024148210ae329ba8209d05bb), python-project-creator-0.8.1.patch (file_00000000e86c82109f604d70342adc0c). Deklarowane 22/22 testów, 13 nowych, tomllib validation, commit 5b0c297 baseline i e611ea4 stability, brak lockfile i oficjalnych typów npm (tymczasowe typy), brak E2E. Sprawdź Pobrane/załączniki, jeśli brak nie blokuj prac, napraw lokalny kod zgodnie z audytem. Jeśli wykorzystasz patch, najpierw porównaj diff i zabezpiecz lokalny baseline. Użytkownik miał problemy z pobieraniem sandbox linków.
ROADMAP (nie implementować przed stabilizacją): v0.9 moduły GitHub Actions (dynamiczne Ruff lint/format, pytest, mypy, build Package tylko jeśli wybrane, .github/workflows/ci.yml, uv/Poetry, bez remote requirement), PySpark Local (pyspark[sql], SparkSession local[*], Java/JAVA_HOME i zgodność, Install Java/Create files only/Cancel) lub Spark Connect Client (pyspark-client, bez lokalnej Java, wymaga serwera), REST API service FastAPI+uvicorn health/test, HTTP API client httpx+tenacity, Email SMTP stdlib smtplib/EmailMessage .env.example bez sekretów. v0.10 szablony Deep Learning extends DS torch/torchvision/tensorboard train/evaluate/model, models/checkpoints, CPU/CUDA wybór bez automatycznych sterowników; Generative AI extends DL transformers/diffusers/accelerate/safetensors/datasets/huggingface-hub lokalne modele tekst/obraz/multimodalne, bez auto-download modeli; LLM Application lekki provider-neutral API/RAG bez DL, pydantic/pydantic-settings/httpx/tenacity, config/client/schema/prompts/services/.env.example; provider SDK, RAG/vector store później jako capabilities. v1.0 E2E Windows/WSL, VSIX, dokumentacja, przygotowanie publikacji. Każdy nowy moduł działa także w istniejącym projekcie i ma przewodnik. Docker i application settings rozważane później.
PIERWSZY KROK: zweryfikuj lokalny katalog i Git, dostępność kandydata, zabezpiecz v0.8.0, wykonaj zatwierdzoną stabilizację v0.8.1, dokumentację spec/roadmap i raport faktycznych testów, blockerów, decyzji. Nie wymagaj od użytkownika ponownego opowiadania koncepcji. Nie publikuj zdalnie ani nie przenoś katalogu. Pracuj po polsku.


## Databricks development starter — 2026-12-07

Scope: use cases 1–4 (existing company checkout, new project, notebooks, reusable
Python logic and local tests). New Project offers an unchecked Databricks capability;
Add Modules supports creator projects. Configure Databricks works independently of
manifest adoption and does not run manager tools or rebuild the environment.
Existing root databricks.yml is validated as YAML and preserved byte for byte.
New configuration contains the final project-derived bundle name, a dev development
target, optional HTTPS workspace host and sync exclusions. Authentication and compute
selection belong to the official Databricks extension. No credentials, uploads or
paid compute are created by PPC. Optional .ipynb, src/package/databricks_example.py
and unittest demonstrate shared logic with expected total 42. Examples are not Spark
connection tests. Conflicting example sets and existing guides are preserved.
Missing VS Code settings use manual Databricks Python setup; existing settings win.
The local environment remains under the project's manager. Connect/runtime matching,
SQL clients, production Jobs/Workflows and CI deployment remain separate follow-up work.
A complete remote acceptance test requires an authenticated company workspace.
The new starter does not qualify every cloud/runtime combination.
