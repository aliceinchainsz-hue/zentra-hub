# Zentra Hub

A local Windows workspace for projects, tasks, personal notes, and cash bookkeeping. It does not submit payments or sync your records to an online account.

## Quick start

1. Download and extract the Windows x64 release package to a folder you own. Keep its files together.
2. If Microsoft Edge WebView2 Runtime is missing, install it from [Microsoft](https://developer.microsoft.com/en-us/microsoft-edge/webview2/).
3. Open **Zentra Hub.exe** and create your own local account. First launch contains one empty workspace and no example records. The application binary is not code-signed.

Windows display language selects Turkish or English automatically. Other display languages use English. The [AI transfer prompt](AGENT-PROMPT.md) is always English.

## Visual design

The Windows interface started in v0.1.0 and is unchanged in v0.1.1. It uses the original Zentra charcoal glass surfaces, soft highlights, keyboard-visible controls, and Turkish/English visual hierarchy. This update is for repository security and traceable Windows packaging, not a visual redesign.

For a versioned download, keep the ZIP and its SHA-256 manifest together. See the [release verification instructions](docs/RELEASE-CHECKLIST.md) for checksum and provenance verification. Windows code signing remains separate.


## Build from source

Use Windows x64 with Node.js, PowerShell, and Visual Studio 2022 or its Build Tools with MSBuild and the desktop .NET toolchain:

    .\get-webview2-sdk.ps1
    node .\assemble.cjs
    .\build.ps1

Open the executable in `dist`. The SDK downloader pins the Microsoft WebView2 package version and checks its SHA-256 before extraction. The runtime is separate and is not bundled. WebView2 SDK binaries and their license and notices are included only in the build output, not in this source repository.

## AI import

Paste [AGENT-PROMPT.md](AGENT-PROMPT.md) into your assistant of choice. In Zentra Hub, open **AI import**, select a local project or task, and paste the proposal or choose its JSON file. Preview it and select the specific rows to apply. The prompt does not grant file access. There is no provider API, background watcher, or automatic write. Imports can add tasks or verified progress, but cannot edit or delete previous entries or access finance, personal notes, sign-in, or program files.

## Storage and backup

The community build uses its own data directory under the Windows user profile; it does not open the previous private edition’s data. The local sign-in screen is not storage encryption. See the [backup and restore guide](docs/backup.md) and [privacy and security notes](SECURITY.md).

## Türkçe

Zentra Hub, projeler, görevler, kişisel notlar ve muhasebe için Windows’ta yerel çalışan bir panodur. İlk açılışta kendi yerel hesabınızı oluşturursunuz. Program hazır kullanıcı, örnek görev veya finans kaydıyla gelmez; banka transferi yapmaz. Windows arayüzü Türkçeyse uygulama Türkçe, İngilizceyse İngilizce açılır. Diğer dillerde İngilizce açılır. [AI aktarım talimatı](AGENT-PROMPT.md) her zaman İngilizcedir.

Windows x64 sürüm arşivini indirip çıkarın ve **Zentra Hub.exe** dosyasını açın. Uygulama imzasızdır; WebView2 Runtime eksikse [Microsoft’tan](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) yükleyin. Derleme ve [yedekleme](docs/backup.md) için yukarıdaki adımları kullanın.

MIT licensed. See [LICENSE](LICENSE), [documentation](docs/README.md), and [CHANGELOG](CHANGELOG.md).
