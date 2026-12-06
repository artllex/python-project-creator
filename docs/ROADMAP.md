# Python Project Creator — roadmap

Źródło: zatwierdzony brief użytkownika, 4 grudnia 2026.
[Pełna specyfikacja](PROJECT_SPEC.md). [Stan walidacji](STABILITY_REPORT.md).
Funkcji przyszłych wersji nie wdrażamy przed zamknięciem stabilizacji.

## v0.8.1 — stabilizacja, bieżący etap

- Lokalny baseline v0.8.0 na main i gałąź fix/v0.8.1-stability.
- Edycja TOML/JSONC bez utraty komentarzy, wersji, extras i ręcznych ustawień;
  pełna walidacja dokumentów oraz odmowa zapisu przy błędach.
- Workspace Trust, poprawne Windows/WSL UNC i vscode-remote WSL.
- Normalizacja PEP 508, walidacja manifestu oraz zgodność zależności modułów/profili/Pythona.
- Odtwarzalna kompilacja z lockfile i oficjalnymi typami; zgodne out.
- Brak narzuconego autora, zachowanie ręcznych przewodników i indeksu.
- Regresje, idempotencja, tworzenie i rozszerzanie istniejącego projektu.
- Rzetelny raport; pełne E2E Windows/WSL i przegląd gałęzi przed uznaniem za stabilne.

## MS-07 — Python and project managers

Zlecona kolejność: etap Python manager; weryfikacja uv i Poetry; PDM jako
dostawca Pythona oraz menedżer bibliotek; Hatch; Conda; testy i przewodniki.
Obie role są osobnymi wyborami. Conda zarządza nimi łącznie.
Bieżące wyniki i ograniczenia: [MANAGER_VALIDATION.md](MANAGER_VALIDATION.md).
Nie oznacza to ukończenia przygotowania całego rozszerzenia do publikacji.

## MS-02 — v0.9 capabilities, implemented

Sześć nowych capabilities wdrożono dla New Project i Add Modules; każda ma guide
w docs/guides/capabilities. Zakres weryfikacji i pozostałe próby zewnętrzne:
[MS02_MODULES.md](MS02_MODULES.md). Nie oznacza to publikacji wersji v0.9.

| Moduł | Zakres |
| --- | --- |
| GitHub Actions | .github/workflows/ci.yml, uv/Poetry/PDM/Hatch/Conda; Ruff lint/format, pytest, mypy i build Package tylko jeśli wybrane; bez wymagania remote |
| PySpark Local | pyspark[sql], SparkSession local[*]; Java/JAVA_HOME i zgodność; Install Java / Create files only / Cancel |
| Spark Connect Client | pyspark-client; bez lokalnej Java, wymagany serwer |
| REST API service | FastAPI + uvicorn, health endpoint i test |
| HTTP API client | httpx + tenacity |
| Email SMTP | stdlib smtplib/EmailMessage, .env.example bez sekretów |

## v0.10 — kolejne szablony, planowane

- Deep Learning rozszerza Data Science: torch/torchvision/tensorboard,
  train/evaluate/model, models/checkpoints, wybór CPU/CUDA bez instalowania sterowników.
- Generative AI rozszerza Deep Learning: transformers/diffusers/accelerate/
  safetensors/datasets/huggingface-hub; lokalne modele tekstowe, obrazowe i multimodalne;
  bez automatycznego pobierania modeli.
- LLM Application: lekki projekt API/RAG niezależny od dostawcy i bez ciężkiego DL;
  pydantic/pydantic-settings/httpx/tenacity, config/client/schema/prompts/services/.env.example.
- SDK dostawców i RAG/vector store później jako capabilities.

## v1.0 — przygotowanie wydania, planowane

- Pełne E2E Windows/WSL, w tym rzeczywisty host rozszerzenia i kreatory VS Code.
- Lokalny VSIX, kontrola zawartości i dokumentacja.
- Krótki opis ENG w README.md i w pełni polski README.pl.md; aktualizacja
  opisu przed wydaniem. Pełne tłumaczenie interfejsu PL/ENG pozostaje planowane.
- Przygotowanie publikacji; publikacja dopiero za osobną zgodą użytkownika.

## Późniejsze rozważania

Docker oraz application settings. Nie należą do stabilizacji ani obecnego zakresu implementacji.

## Historia przekazana przez użytkownika

v0.2 uv/Poetry/Windows/WSL → v0.2.1 open folder → v0.2.2 Bayesian →
v0.3 Quarto → v0.4 Git/extensions/SQLAlchemy → v0.4.1 Minimal/Python 3.11 →
v0.5 moduły/profile/manifest → v0.6 kolejność/adopcja → v0.6.1 latest patch →
v0.7 refaktor → v0.8 przewodniki. Archiwum v13 odpowiada v0.8.0.

## Documentation coverage — completed (MS-09)

Wszystkie dotychczasowe moduły oraz sześć nowych capabilities MS-02 mają generowany guide. Dodano osobne przewodniki
szablonów Minimal, Data Science, Machine Learning, Bayesian Marketing i Package
(w tym build/twine). Nowe funkcje wymagają guide, indeksu, linków i zachowania
ręcznych zmian. Dobierać instrukcje i polecenia do wybranego menedżera.

## Remote execution — planned (MS-10)

Rozdzielić lokalizację plików, środowisko developerskie, dostawcę Pythona,
menedżera bibliotek i backend obliczeń. Nie dodawać usług compute do Python manager.

Kolejność: Remote SSH / ogólny zdalny Linux; Jupyter/JupyterHub; Spark Connect
(wspólnie z MS-02); Databricks Connect; oficjalna integracja Colab; ocena
Azure ML, SageMaker i Vertex AI Workbench. Wersja wydania do ustalenia.
Kontenery i Codespaces pozostają osobnym późniejszym zakresem.

Każdy backend wymaga przewodnika, testu połączenia, kontroli kompatybilności,
autoryzacji poza manifestem, określenia miejsca instalacji i uruchamiania oraz
zakresu New Project/Add Modules. Bez automatycznego tworzenia płatnych zasobów.
To plan, nie obecna funkcja. Obecny routing obsługuje Windows/WSL.

Źródła projektu integracji:
- [Remote SSH](https://code.visualstudio.com/docs/remote/ssh)
- [Jupyter kernels](https://code.visualstudio.com/docs/datascience/jupyter-kernel-management)
- [Spark Connect](https://spark.apache.org/docs/latest/spark-connect-overview.html)
- [Databricks Connect](https://docs.databricks.com/aws/en/dev-tools/databricks-connect/python/install)
- [Official Colab extension](https://github.com/googlecolab/colab-vscode)
## Stabilization progress — 6 December 2026

MS-09: zamknięty. Przewodniki wszystkich szablonów i obsługi kreatora są
generowane modularnie, zachowują ręczne zmiany i mają wykonane przykłady.
MS-01: 97%, nadal aktywny. Szablony Windows/WSL oraz lokalny VSIX zostały
zweryfikowane. Pozostało potwierdzenie pełnego GUI; automatyzacja interfejsu
nie startuje, a próba natywnego wyboru folderu w hoście zwróciła anulowanie.
Szczegóły: [documentation and stability](DOCUMENTATION_AND_STABILITY.md).

## Stabilization completed — 6 December 2026

MS-01 zamknięty po ręcznym potwierdzeniu pierwszego otwarcia świeżego projektu
bez ostrzeżeń, po poprawce Ruff. MS-09 również zakończony. Wcześniejszy wpis 97%
jest historyczny. Pełna macierz GUI i przygotowanie publikacji nadal w MS-04.
