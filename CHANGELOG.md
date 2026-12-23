# Changelog

## 0.1.3

- Update the pinned Microsoft WebView2 SDK to 1.0.4402.50 with a verified package checksum.
- Keep the Windows Evergreen Runtime separate; no changes to local data, account, or ledger formats.

## 0.1.2

- Improve project icon contrast across the dark interface.
- Use the same workspace background on the accounting screen.
- Restore cash deposits from the accounting interface.

## 0.1.1

- Keep the v0.1.0 visual design and application behavior unchanged.
- Harden the GitHub contribution, private reporting and dependency-update workflow.
- Pin CI actions by commit and prepare allowlisted, versioned Windows ZIPs with SHA-256 and build provenance from the tested tag.
- Windows builds remain unsigned; Microsoft Edge WebView2 Runtime is still required.


## 0.1.0

- Turkish and English interface selected by Windows display language.
- Windows build uses a pinned WebView2 SDK and includes its redistribution notices.

- First-run local account with a user-chosen name and password.
- Clean workstation starts with one generic workspace and no tasks, notes, milestones or financial records.
- Provider-agnostic, reviewed local JSON import for task and verified-progress proposals.
- Existing entries are never edited or deleted by the import. Repeating a proposal does not create duplicates.
