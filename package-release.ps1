[CmdletBinding()]
param(
    [string]$BuildDir = (Join-Path $PSScriptRoot 'dist'),
    [string]$OutputDir = (Join-Path $PSScriptRoot 'release-output')
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$required = @('Zentra Hub.exe', 'Microsoft.Web.WebView2.Core.dll',
    'WebView2Loader.dll', 'LICENSE', 'WEBVIEW2-LICENSE.txt', 'WEBVIEW2-NOTICE.txt')
$items = @($required | ForEach-Object {
    $file = Join-Path $BuildDir $_
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw "Missing release input: $_" }
    $file
})
$items += Join-Path $PSScriptRoot 'README.md'
$items += Join-Path $PSScriptRoot 'CHANGELOG.md'
$items += Join-Path $PSScriptRoot 'SECURITY.md'
[void][IO.Directory]::CreateDirectory($OutputDir)
$name = 'Zentra-Hub-Windows-x64.zip'
$archive = Join-Path $OutputDir $name
if (Test-Path -LiteralPath $archive) { throw 'Package already exists; use an empty output directory.' }
Compress-Archive -LiteralPath $items -DestinationPath $archive -CompressionLevel Optimal
$digest = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant()
$digest + '  ' + $name | Set-Content -LiteralPath (Join-Path $OutputDir 'SHA256SUMS.txt') -Encoding ascii
