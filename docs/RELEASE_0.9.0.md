# Public preview release candidate 0.9.0

Prepared: 13 December 2026. **Not published.** This is a public preview candidate,
not a claim that the full release matrix or all cloud integrations are qualified.

## Artifact

- `artifacts/python-project-creator-0.9.0.vsix`
- MIT license, publisher ID `artllex`, extension ID `python-project-creator`.
- VSIX marked pre-release. 646 archive entries; 3,564,008 bytes.
- SHA-256: `f785e59c8524d3db98996e9aa6c6a43e1d0ab03cb9c8df9a74980bd69ac0f9c6`.
- Companion SHA file in artifacts. Artifacts are ignored by Git.

## Changes for distribution

- Removed private/UNLICENSED metadata; added MIT license, repository, support links,
  keywords and changelog. Rewrote English/Polish introductions and the generated
  project-creator guide to match the current wizard.
- Pinned VSCE as a development tool. Its minimatch dependency is overridden to
  11.0.13 to address the reported advisories; packaging and archive checks passed.
- Explicit package allowlist includes runtime JavaScript, resources, production
  dependencies and public README/license/changelog. Project tests, source maps in
  out, local test projects, PM metadata, audit reports and unrelated scratch files
  are excluded. Bundled third-party packages retain their upstream license files.
- Added `npm run package:preview` and CI for Windows/Linux verification plus a
  downloadable Windows VSIX artifact. CI has not yet run on GitHub.
- Updated the old host test from obsolete flat-preview counts to collapsed-group
  selection, counters and acceptance. The filesystem/WSL assertions remain intact.

## Verification

- `npm run verify`: formatting, TypeScript build and 222 tests passed.
- npm audit: zero findings in production and development dependency trees.
- Native installed VS Code host: activation, QuickPick accept/cancel, collapsed setup
  selection, all five manager generation paths, module updates, manual JSONC,
  idempotence, WSL UNC generation and Remote WSL URI roundtrip passed.
- Host rerun against extracted VSIX passed; installation into an isolated extension
  directory/profile succeeded. No change to the user's normal installed extension.
- Final archive runtime/resources bytes match the checked working tree.
- VSCE recommends bundling for startup/package performance (646 files). This is an
  optimization warning, not a passed startup benchmark; no bundling refactor was added.

## Remaining limits and decisions

- Spark Connect end-to-end execution against a compatible server is still pending.
- Databricks extension 3.3.0 hardcodes client 1 for serverless Python-file workflow
  submission. The user deferred this issue; PPC does not patch that extension.
- Heavy AI/GPU and exhaustive manager/platform runtime combinations remain unqualified.
- Jupyter local kernel auto-selection depends on a capability-checked upstream
  compatibility API. Notebook cell defaults are covered separately.
- Hosted GitHub Actions run, publisher account/ownership verification and actual
  Marketplace publication are pending. No commit, push or publication was performed.
- Production authentication and paid cloud resources were not created for release.

## Repeat and publish

Run `npm ci`, `npm run verify`, `npm audit`, then `npm run package:preview`.
After final artifact review and explicit publication approval, use the Marketplace
publisher account that owns `artllex`. Do not paste publishing tokens into
chat, repository files or logs. Publish the exact tested VSIX as pre-release, or
prepare and qualify a distinct stable version. See Microsoft's publishing guide:
https://code.visualstudio.com/api/working-with-extensions/publishing-extension

The working tree includes earlier authorized changes that have not yet been
committed; review and commit them as a separate user-requested step before publishing.

## Publication preparation update

Restored the approved English/Polish introductory description from commit c9616dd, retaining current feature and limitation sections. Rebuilt and verified README inclusion. Updated artifact SHA-256: `97cdfa107ebf8d2547f9e0e28c69e65bc75054d98cb3d41822716de08f54a86a`; size 3564793 bytes. The earlier hash above describes the previous candidate. Publication is authorized by the user; Marketplace sign-in is pending.

## Icon added

Original flat folder/code/add symbol: transparent 256x256 PNG plus SVG source in resources/branding. Manifest icon and packaged bytes verified. Final current SHA-256: `f9f0b9e2450e237bd5a4969d40082e0007abcf7e6e2f2d7ac8f5514388fe4694`; 3574874 bytes. Prior hashes in this report describe superseded candidates. Marketplace sign-in/publication remains pending.

## Marketplace submission - Artllex

The user created publisher Artllex (`artllex`) and authorized continued publication. Updated manifest publisher, rebuilt the preview VSIX; formatting, compilation and all 222 tests passed. Packaged manifest and icon bytes verified. Current SHA-256: `e11c0ce6e33c374943088699e691d09eeecb0d0aa33edba9b295b4b380f9d501`; size 3574858 bytes. Submitted through Marketplace publisher portal; version 0.9.0 is Public and currently Verifying. Public listing was not yet available at the initial check. Earlier publisher IDs and hashes describe superseded candidates.
