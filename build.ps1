[CmdletBinding()]
param(
    [string]$OutDir,
    [switch]$Test,
    [string]$WebView2SdkPath = (Join-Path $PSScriptRoot '.packages\WebView2')
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
if (-not (Test-Path -LiteralPath $vswhere -PathType Leaf)) { throw 'Install Visual Studio 2022 or its Build Tools.' }
$vs = & $vswhere -latest -products '*' -requires Microsoft.Component.MSBuild -property installationPath
if (-not $vs) { throw 'Visual Studio with MSBuild was not found.' }
$compiler = Join-Path $vs 'MSBuild\Current\Bin\Roslyn\csc.exe'
$framework = Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319'
$core = Join-Path $WebView2SdkPath 'lib\net462\Microsoft.Web.WebView2.Core.dll'
$loader = Join-Path $WebView2SdkPath 'runtimes\win-x64\native\WebView2Loader.dll'
$sdkLicense = Join-Path $WebView2SdkPath 'LICENSE.txt'
$sdkNotice = Join-Path $WebView2SdkPath 'NOTICE.txt'
$production = Join-Path $PSScriptRoot 'dist'
if (-not $OutDir) {
    $OutDir = if ($Test) { Join-Path $PSScriptRoot 'host-test\app' } else { $production }
}
$OutDir = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutDir)
if ($Test -and $OutDir.TrimEnd('\') -eq $production) {
    throw 'Test builds must use a separate directory.'
}
$html = Join-Path $PSScriptRoot 'index.html'
$icon = Join-Path $PSScriptRoot 'zentra-hub.ico'
$manifest = Join-Path $PSScriptRoot 'app.manifest'
$src = @((Join-Path $PSScriptRoot 'Host.cs'), (Join-Path $PSScriptRoot 'Store.cs'), (Join-Path $PSScriptRoot 'Ledger.cs'), (Join-Path $PSScriptRoot 'Manager.cs'), (Join-Path $PSScriptRoot 'LocalAuth.cs'))
foreach ($path in @($compiler, $core, $loader, $sdkLicense, $sdkNotice, $html, $icon, $manifest) + $src) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Missing input $path" }
}
if ((Get-Item -LiteralPath $core).VersionInfo.FileVersion -ne (Get-Item -LiteralPath $loader).VersionInfo.FileVersion) {
    throw 'WebView2 managed and native libraries have different versions.'
}
if ((Get-Item -LiteralPath $html).Length -ge 2MB) {
    throw 'The embedded view must be smaller than 2 MB.'
}
[void][IO.Directory]::CreateDirectory($OutDir)
$exe = Join-Path $OutDir 'Zentra Hub.exe'
$options = @(
    '/nologo', '/noconfig', '/nostdlib+', '/codepage:65001', '/langversion:latest',
    '/target:winexe', '/platform:x64', '/deterministic+', '/optimize+', '/debug-',
    "/win32manifest:$manifest", "/win32icon:$icon", "/resource:$html,index.html",
    "/out:$exe", "/reference:$core"
)
foreach ($name in @('mscorlib', 'System', 'System.Core', 'System.Drawing', 'System.Windows.Forms',
        'System.Web.Extensions', 'System.Web', 'System.Xml', 'System.Runtime.Serialization', 'System.Security')) {
    $options += "/reference:$framework\$name.dll"
}
if ($Test) { $options += '/define:RYN_TEST' }
& $compiler @options @src
if ($LASTEXITCODE -ne 0) { throw "Build failed ($LASTEXITCODE)" }
Copy-Item -LiteralPath $core, $loader -Destination $OutDir -Force
Copy-Item -LiteralPath $sdkLicense -Destination (Join-Path $OutDir "WEBVIEW2-LICENSE.txt") -Force
Copy-Item -LiteralPath $sdkNotice -Destination (Join-Path $OutDir "WEBVIEW2-NOTICE.txt") -Force
Copy-Item -LiteralPath (Join-Path $PSScriptRoot "LICENSE") -Destination $OutDir -Force
Write-Output $exe
