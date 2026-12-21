[CmdletBinding()]
param(
    [string]$BuildDir = (Join-Path $PSScriptRoot 'dist'),
    [string]$OutputDir = (Join-Path $PSScriptRoot 'release-output'),
    [string]$ExpectedTag
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
Add-Type -AssemblyName System.IO.Compression.FileSystem
$OutputDir = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDir)
$BuildDir = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($BuildDir)

$binNames = @('Zentra Hub.exe', 'Microsoft.Web.WebView2.Core.dll',
    'WebView2Loader.dll', 'LICENSE', 'WEBVIEW2-LICENSE.txt', 'WEBVIEW2-NOTICE.txt')
$docNames = @('README.md', 'CHANGELOG.md', 'SECURITY.md', 'AGENT-PROMPT.md',
    'CODE_OF_CONDUCT.md', 'CONTRIBUTING.md', 'RELEASE-GATES.md',
    'docs/backup.md', 'docs/README.md', 'docs/RELEASE-CHECKLIST.md')
$entries = [ordered]@{}
foreach ($item in $binNames) { $entries[$item] = Join-Path $BuildDir $item }
foreach ($item in $docNames) { $entries[$item] = Join-Path $PSScriptRoot $item }
foreach ($file in $entries.Values) {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw "Missing release input: $file" }
}
$fileVersion = [System.Diagnostics.FileVersionInfo]::GetVersionInfo(
    (Resolve-Path -LiteralPath $entries['Zentra Hub.exe']).Path).FileVersion
if ($fileVersion -notmatch '^([0-9]+[.][0-9]+[.][0-9]+)[.]0$') { throw "Invalid Windows file version: $fileVersion" }
$tag = 'v' + $Matches[1]
if ($ExpectedTag -and $tag -cne $ExpectedTag) { throw "Windows file version $tag does not match tag $ExpectedTag." }
[void][IO.Directory]::CreateDirectory($OutputDir)
$name = "Zentra-Hub-$tag-Windows-x64.zip"
$archive = Join-Path $OutputDir $name
$sums = Join-Path $OutputDir 'SHA256SUMS.txt'
if ((Test-Path -LiteralPath $archive) -or (Test-Path -LiteralPath $sums)) {
    throw 'Package output already exists; use an empty output directory.'
}
$zip = [IO.Compression.ZipFile]::Open($archive, [IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($entry in $entries.GetEnumerator()) {
        [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $entry.Value, $entry.Key,
            [IO.Compression.CompressionLevel]::Optimal)
    }
} finally { $zip.Dispose() }
$digest = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant()
[IO.File]::WriteAllText($sums, ($digest + '  ' + $name + [char]10), [Text.Encoding]::ASCII)
