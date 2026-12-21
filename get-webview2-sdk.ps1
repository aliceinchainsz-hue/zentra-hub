[CmdletBinding()]
param([string]$Destination = (Join-Path $PSScriptRoot '.packages\WebView2'))
$ErrorActionPreference = 'Stop'
$release = '1.0.2903.40'
$expected = 'EF128016DD1E51C59178C827ED5B8AA3322C57AFA8675D930F8109505542AD74'
$Destination = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination)
$uri = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$release/microsoft.web.webview2.$release.nupkg"
$zip = Join-Path ([IO.Path]::GetTempPath()) ('zentra-webview2-' + [Guid]::NewGuid().ToString('N') + '.zip')
try {
    Invoke-WebRequest -Uri $uri -OutFile $zip -MaximumRedirection 0 -TimeoutSec 90
    $hash = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash
    if ($hash -ne $expected) { throw 'Unexpected WebView2 SDK checksum.' }
    Expand-Archive -LiteralPath $zip -DestinationPath $Destination -Force
    Write-Output $Destination
} finally {
    if (Test-Path -LiteralPath $zip) { Remove-Item -LiteralPath $zip }
}
