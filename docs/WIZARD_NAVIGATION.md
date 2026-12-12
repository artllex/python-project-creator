# Wizard navigation and error messages

New Project and Change Template/Add Modules use a navigation session.
The Back arrow restores preceding input without generating project files.
Selections, typed drafts and additional requirements survive returning forward.
Snapshots are scoped to one wizard; cancellation ends that wizard. Conditional
steps remain conditional (for example Conda does not ask for a separate manager).
Changing an upstream choice re-evaluates the subsequent flow and validates choices
against currently available list items. Native folder/file dialogs retain their
own operating-system controls; Back is on the creator's QuickInput screens.

Multi-selection lists have Select all and Deselect all toolbar buttons.
Without a search filter they include collapsed groups and hidden leaf choices.
With a filter they act on matching labels/details and preserve other selections.
Project setup keeps the dependency relationship between the aggregate install
task and its prerequisite tasks. Additional requirement text is independent of
checkbox bulk operations.

Download errors now identify a known network timeout and the package where
available. For example: `Package download timed out (ruff)` with a suggestion to
check connectivity/proxy and increase `UV_HTTP_TIMEOUT`. Certificate failures
and dependency conflicts have separate explanations. Arbitrary command output
is not copied into notifications; full diagnostics remain in Output. No global
network configuration was changed and no automatic install retry was added.

Verification: 160 regression tests PASS; TypeScript and formatting checks PASS.
Real VS Code 1.150.0: preset -> libraries -> Back -> preset -> libraries preserves
library and extra requirements. Bulk controls exist in the native toolbar.
Full existing extension-host suite also PASS, including Windows/WSL file handling.
Manual acceptance: return from Step 3 to Step 2 and forward; test select/clear with
collapsed groups; test capabilities and setup; return from project name to prior
choices. Escape should cancel without creating a project.


Step 8 regression: createQuickPick requires selectedItems to be set explicitly;
QuickPickItem.picked alone is for showQuickPick and does not restore checkboxes.
The shared input now sets actual selectedItems on first display and return,
including an explicitly empty selection. Regression assertions cover actual
selectedItems and native Step 8 -> Step 9 -> Back -> Step 8 acceptance in VS Code
1.150.0. All 160 automated tests pass.

Requested toolbar placement beside Back remains unavailable with the native
QuickInput API. Custom buttons expose title/inline/input locations, without a
left-title placement. Back is special. Supporting that exact layout requires a
custom wizard panel; no unsupported renderer patches or fake Back buttons were
introduced. See https://code.visualstudio.com/api/references/vscode-api#QuickInputButtonLocation.


Search/title follow-up: Project setup is titled Step 7, and auxiliary AI/package
inputs carry their owning step number while the wizard is active. Searching in
Step 3 temporarily exposes all library rows to the native filter, including
members of collapsed groups. Clearing the search restores the user's prior
expansion state without clearing hidden selections. Native VS Code 1.150.0
regression: find NumPy from collapsed groups, uncheck it while filtered, retain
pandas, clear search and accept only pandas. All 162 regression tests PASS.


Step 2 application grouping: nine visible presets in four separator groups
(Custom selection, Data analysis, Modelling, Generative AI). Labels and descriptions
match the application, with explicit starting libraries/capabilities. One Deep
Learning preset starts with NumPy/TensorBoard and leaves framework choice to Step 3.
The ML library set is unchanged. Package creation/publishing remains capabilities.
Legacy Package/PyTorch/Keras IDs remain registered for manifests/guides; editing a
recorded legacy selection exposes its current preset in a separate section.
No preset ID migration, uninstallation or automatic framework combination occurs.
163 automated tests and native VS Code 1.150.0 preset acceptance/cancellation PASS.


Live summary/row-height fix: every library checkbox edit now republishes fresh
QuickPick item objects and restores selectedItems by ID. Mutating cached rows
without reassigning items updated the model but left native text stale. Fresh
identities also allow the expected selection echo to unlock the refreshed list.
Empty group detail is undefined, not a space, so the native row omits the second
line. keepScrollPosition and active-item ID restoration retain browsing context.
164 unit/regression tests PASS. Both native picker suites PASS on VS Code 1.150.0;
repeated Transformers 0/6 -> 1/6 -> 0/6 updates, omission of empty detail,
search preservation and Step 8 Back restoration are covered.


Latest layout decision supersedes dynamic group height: group titles have no
inline counter. Every group retains a detail line beginning with its count,
for example `0/4` or `2/4 · NumPy, pandas`. Empty groups keep that count line;
library checkbox edits continue to refresh immediately.


Preset variant follow-up: native expandable Step 2 lists now offer one variant
per preset. Separate accepted preferences persist via context.globalState; no
preference writes on highlight, expansion, Back or Escape. Remember Last Selection
controls reading/writing these preferences. A confirmed Step 2 choice survives
cancelling later stages. Custom has no artificial sublist. Bayesian adds a general
PyMC/ArviZ template alongside the existing Marketing template. Variants select
only their own direct engine/framework (the full ML model set remains a choice).
Additional requirement drafts are shared across preset/variant navigation.
Variant metadata is persisted/validated in manifests; old manifests remain valid.
Five-manager generation/update tests preserve manual pins and chosen variant IDs.
Native VS Code 1.150.0 restores Polars, Bayesian, H2O and LangGraph sublist choices.
No heavy framework installation, GPU execution, Java cluster or API request was
performed for this UI change. New package sets still require manager resolution.
Current ArviZ Python requirement: https://github.com/arviz-devs/arviz/blob/main/pyproject.toml.


Latest Step 2 flow supersedes expandable sublists: Data Analysis offers two
right-side native item buttons, named pandas/Polars in their tooltips. These
select the foundation and proceed directly; Enter uses the remembered foundation.
Native QuickInput item buttons are icons, not text-labelled buttons.
Other presets open a separate Step 2.1 variant picker. Back returns to the
preset list without committing a new preference. Custom and legacy recorded
presets remain direct choices. Existing variant IDs, preferences and Step 3
customisation are unchanged. 169 regression tests PASS; native VS Code 1.150.0
verifies separate Bayesian/AutoML/LLM variant selection and remembered Polars.
Unit tests cover both Data Analysis item-button actions, intermediate Back,
cancellation, remembered state and extra-package preservation.


Latest workflow supersedes the earlier Data Analysis buttons and statistics
variants: both are direct presets. Step 2.1 variant/model details contain only
Libraries and Capabilities. ML selects any subset of the four model libraries
with checkboxes (the existing tools remain); selections are encoded canonically,
validated and persisted in preferences/manifests, including an empty model subset.
Old all/single-model and other legacy variant metadata remains readable.
Capabilities move to Step 4, before Python manager 5, version 6, project manager 7
and setup 8. Development tooling/name retain 9/10. 171 regression tests PASS;
native VS Code 1.150.0 verifies model-subset restoration, direct presets and Back.


## Combined final setup

Development tooling is Step 8. Step 9 combines the project name and project setup: the input holds the name, while action rows remain visible regardless of that text. Invalid names prevent acceptance. Back preserves both the name and checkbox choices. The Project Manager row is a mockup only and performs no registration. Version control expands to Git and an SVN mockup; the SVN option performs no repository operation.


## Machine Learning hierarchy in Step 3

Machine Learning is a single collapsed parent containing three independently expandable subgroups: Models, Tuning and interpretation, then AutoML. The parent and subgroup rows show selected counts and package names. Both parent and subgroups start collapsed; collapsing preserves package selections. Searching temporarily reveals matching libraries in the nested groups and clearing the search restores the previous expansion state. Bulk selection continues to reach hidden libraries.

This is presentation-only grouping. The logical groups `ml`, `ml-tools` and `automl` remain separate, so preset memory still stores only originally suggested groups. Placing AutoML under Machine Learning does not make AutoML eligible for a preset that suggested only models and tuning tools. Step 2.1 remains a separate variant screen.


## ML direct selection and aligned details

Machine Learning now proceeds directly from Step 2 to Step 3, without its former Step 2.1 model picker. Models are selected in the expandable Models subgroup. Previously saved model subsets remain valid. Other presets retain their intermediate variant screens.

Descriptions and count lines follow the same indentation level as their labels: ML subgroup details are indented one level and package descriptions follow the package's nesting level. Nonbreaking spaces preserve the visible indentation in native QuickPick rendering.
