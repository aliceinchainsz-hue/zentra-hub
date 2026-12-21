# Release gates / Yayın kabulü

Baseline: the existing project family uses separate quick-start, documentation, security, changelog and contribution information, plus MIT licensing. This candidate uses that structure rather than carrying over the author's private workspace or Git history.

- Privacy: inspect the literal source, archive member names, sample data, built executable, published content, commit metadata and repository ownership independently. Never publish the older private repository or its history.
- Fresh install: clean default project only; no copied users, tasks, projects, financial records, personal notes or tokens. Each Windows user creates their own local account. The community edition uses its own local data directory and does not open the older edition's data.
- Local AI transfer: preview is read-only; write only selected rows; no edits, deletes, financial writes or private-note reads. Verify stale target, row masking, repeat submission and rejection without an authenticated session.
- Language: Turkish Windows -> Turkish, English Windows -> English. Other Windows UI languages fall back to English. The AI prompt file is always English; its proposals may use the user's language. Login wiring alone is not a localization pass. Projects, tasks, notes, finance, settings, validation errors, dialogs, accessibility labels and formats must all pass in both languages.
- Distribution: maintain reproducible source build instructions. Verify runtime prerequisites, exact redistributable dependencies, notices, checksums, and first launch and backup/restore on another clean Windows environment. Disclose unsigned status if unsigned; do not represent it as signed.
- Publication: MIT, matching copyright credit for this project family. Use a separate public repository on the maintainer’s existing account. Create a fresh history without the private development repository or private author metadata. Verify the public repo and release contents after publishing.

Do not claim a green gate without corresponding evidence. Do not publish while a gate is open.

For further releases, follow the [release acceptance checklist](docs/RELEASE-CHECKLIST.md).
