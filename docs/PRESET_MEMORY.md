# Preset memory and user presets

Each preset has independent local VS Code extension state. Built-in presets keep an immutable definition; remembering a choice never changes which library groups they originally suggested.

## Libraries

Step 3 remembers the complete selection, including an empty selection, only in groups where the original preset suggests at least one package. Selecting an additional package in one of these groups is remembered. Selecting packages in other groups affects only the current project. Known custom requirements follow the same group policy; unclassified requirements are session-only for built-in presets. Changing a Step 2.1 variant replaces the groups actually changed by that variant while retaining other remembered groups.

## Later choices

Capabilities, Python/provider and project manager, Python version, development profile and its custom modules, and all final setup checkboxes are remembered independently of library-group suggestions. Supported AI compute choices are remembered only where the original preset suggests AI libraries. Databricks workflow choice is remembered; project-specific names, workspace connection fields, executable paths, authentication fields and credentials are not. Existing interpreters are selected again in the current target environment. A fresh project name is always generated.

Accepted stages are saved; cancelling a stage does not save its unfinished input. Back retains current in-session drafts, scoped to the preset. The `Remember Last Selection` setting disables automatic reads/writes; explicitly saved user presets remain available.

## User presets

The plus button in Step 2 starts a named empty preset. Configure libraries and the following stages, then confirm **Save preset**. The final **Save preset** screen saves the configuration in **My presets** and returns to Step 2. It creates no project and does not initialize version control or install packages. Select the saved preset afterward to create a project. Cancelling beforehand leaves no permanent preset. Its initial libraries (and explicit additional requirements), safe AI options and later-stage choices form the immutable definition. Later use follows the same group memory rule. The generated project retains the compatible Minimal template identity; the user preset is a local wizard configuration, not a new provisioning plugin.

The restore button beside a preset clears its remembered overrides and variant preference. Built-ins return to factory defaults; user presets return to their initially saved definition. Other presets are unaffected.


## Deleting user presets

Use the trash button in Step 2. It opens a list containing only saved user presets. Choosing one opens a modal confirmation. **Delete** removes that preset and its remembered overrides; **Cancel** or Escape preserves it. Both paths return to the preset list. Built-in presets and existing project folders are never deleted.



## Current wizard sections

After Step 3 (libraries), Step 4 selects program capabilities, including Quarto reports. Step 5 selects development tooling: Quick/Standard/Strict/Custom; Custom also offers GitHub Actions, pre-commit and distribution build/publish tools. Step 6 chooses Local or Databricks. Local optionally configures Jupyter and Spark in Step 6.1; Databricks uses workspace infrastructure. Python manager/version/project manager follow in Steps 7/8/9; final setup is Step 10.

Quarto remains a reporting capability; its current local execution dependencies are resolved automatically. Older remembered choices are migrated into the new sections. This ordering change does not add remote dependency deployment.
