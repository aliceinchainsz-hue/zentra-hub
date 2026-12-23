[CmdletBinding()]
param([string]$Destination = (Join-Path $PSScriptRoot '.packages\WebView2'))
$ErrorActionPreference = 'Stop'
$release = '1.0.4402.50'
$expected = 'CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B'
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
