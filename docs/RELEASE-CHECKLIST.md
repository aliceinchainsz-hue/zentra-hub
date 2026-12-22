# Release acceptance / Yayın kabulü

A source branch, a tag, and a published release are different things. Do not replace an earlier published artifact.

- [ ] Select an exact commit SHA on protected `main` after review. Confirm all mandatory checks completed successfully for **that SHA**, not just the latest branch run or an earlier tag.
- [ ] In a new Windows user profile, VM or equivalent clean environment, follow the **published user instructions** with only the source tag or the candidate package. Use synthetic data. Exercise startup, representative core workflow, and backup/restore into an isolated target when supported. Record OS, tool versions and commands.
- [ ] Confirm version, exact commit, installation/upgrade instructions, changes, and known issues in the release notes. Record the clean-install receipt; do not include actual customer data or internal filesystem paths.
- [ ] Create the version tag for that SHA and verify the tag resolves to the same commit (`git rev-parse "<tag>^{commit}"`). Publish only after review; include the exact tag/commit and test links in the release notes.
- [ ] For downloadable build artifacts, publish a SHA-256 manifest alongside the artifacts. Download from the actual release page in a clean environment and compare its SHA-256 before marking the release verified. For source-only releases, state that explicitly; GitHub's generated source archives are not custom build artifacts.
- [ ] Recheck the public release page, verification instructions and the private advisory link after approval. Require tests and human review of dependency-update PRs; do not configure automatic merging.

## Windows installer-free ZIP

The Windows workflow builds and tests the exact tagged commit. On every successful build it then packages the tested run's production output and emits `Zentra-Hub-v0.1.1-Windows-x64.zip` and `SHA256SUMS.txt` as the `zentra-hub-windows-release` workflow artifact. Independent disposable Windows jobs open the genuine published v0.1.0 and candidate production ZIPs in clean profiles. They require a native window and first-run WebView bridge, then close the exact process without creating a local account. Only a successful tag run attaches a GitHub build provenance attestation to the ZIP. The workflow **does not** create or change a GitHub Release.

Use the tag run's artifact rather than rebuilding the binary independently after testing. Extract the outer GitHub Actions artifact ZIP, then verify the inner application ZIP and its provenance before publishing manually:

~~~powershell
Get-FileHash .\Zentra-Hub-v0.1.1-Windows-x64.zip -Algorithm SHA256
Get-Content .\SHA256SUMS.txt
gh attestation verify .\Zentra-Hub-v0.1.1-Windows-x64.zip --repo aliceinchainsz-hue/zentra-hub-community --signer-workflow aliceinchainsz-hue/zentra-hub-community/.github/workflows/windows-build.yml --source-ref refs/tags/v0.1.1 --source-digest ec6a72c430380f8226e8035e26336df5ed97caf4
~~~

Download v0.1.1 from the [current release page](https://github.com/aliceinchainsz-hue/zentra-hub/releases/tag/v0.1.1). This artifact was signed before the repository was renamed; its certificate permanently records `aliceinchainsz-hue/zentra-hub-community`, so the v0.1.1 command uses that historical name. For tags built after the rename, use `aliceinchainsz-hue/zentra-hub` and match the signer workflow, tag and source commit to the intended release. The attestation and SHA-256 are not Windows executable signing. If the executable remains unsigned, disclose that in release notes. Validate unzip, first run (TR/EN with clean profiles), and backup/restore with synthetic data.

## Pinned WebView2 SDK

The SDK is a checksum-pinned manual NuGet download in `get-webview2-sdk.ps1`, not a NuGet project manifest that Dependabot can safely update. Review the official Microsoft package and runtime release notes monthly or when a relevant advisory arrives. Update version and independently verified package SHA-256 together, then run Windows CI and clean-profile checks. Do not relax the checksum and do not bundle the separate Evergreen runtime.
