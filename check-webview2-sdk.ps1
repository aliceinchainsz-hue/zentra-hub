[CmdletBinding()]
param([switch]$SelfTest)
$ErrorActionPreference = 'Stop'

function Get-WebView2Review {
    param([string]$Pin, $SearchResponse)
    $packageId = 'Microsoft.Web.WebView2'
    $matches = @($SearchResponse.data | Where-Object { $_.id -eq $packageId })
    if ($matches.Count -ne 1 -or $matches[0].verified -ne $true) {
        throw 'NuGet did not return one verified Microsoft.Web.WebView2 package.'
    }
    $latest = [string]$matches[0].version
    if ($Pin -notmatch '^\d+(?:\.\d+){2,3}$' -or $latest -notmatch '^\d+(?:\.\d+){2,3}$') {
        throw 'Cannot compare missing or non-stable WebView2 versions.'
    }
    if ([version]$latest -gt [version]$Pin) {
        throw "WebView2 SDK review needed: pinned $Pin; latest listed stable $latest. Review the official release notes and independently verify a new checksum before making a PR. https://www.nuget.org/packages/Microsoft.Web.WebView2/"
    }
    if ([version]$latest -lt [version]$Pin) {
        throw "Pinned WebView2 SDK $Pin is ahead of listed stable $latest. Confirm the status of the pin on NuGet before changing anything."
    }
    Write-Output "WebView2 SDK pin matches the latest listed stable version: $Pin."
}

if ($SelfTest) {
    function New-Response($Latest, $Id = 'Microsoft.Web.WebView2', $Verified = $true) {
        @{ data = @(@{ id = $Id; version = $Latest; verified = $Verified }) }
    }
    function Assert-Fails($Response, $Expected) {
        try { Get-WebView2Review '1.0.9.4' $Response | Out-Null } catch {
            if ($_.Exception.Message -notlike $Expected) { throw }
            return
        }
        throw "Expected failure matching $Expected."
    }
    if ((Get-WebView2Review '1.0.9.4' (New-Response '1.0.9.4')) -notlike '*matches*') { throw 'Current pin failed.' }
    Assert-Fails (New-Response '1.0.10.1') '*review needed*'
    Assert-Fails (New-Response '1.0.8.9') '*ahead of listed stable*'
    Assert-Fails (New-Response '1.0.11.1-prerelease') '*non-stable*'
    Assert-Fails (New-Response '1.0.10.1' 'Unrelated.WebView2') '*one verified*'
    Assert-Fails (New-Response '1.0.10.1' 'Microsoft.Web.WebView2' $false) '*one verified*'
    Assert-Fails @{data=@()} '*one verified*'
    Write-Output '7 WebView2 watch fixtures passed.'
    return
}

$downloader = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'get-webview2-sdk.ps1') -Raw
$pinLines = [regex]::Matches($downloader, '(?m)^\s*\$release\s*=\s*''(?<pin>\d+(?:\.\d+){2,3})''[ \t]*\r?$')
if ($pinLines.Count -ne 1) { throw 'Expected one WebView2 SDK pin in get-webview2-sdk.ps1.' }
$pin = $pinLines[0].Groups['pin'].Value
$index = Invoke-RestMethod -Uri 'https://api.nuget.org/v3/index.json' -MaximumRedirection 0 -TimeoutSec 20
$search = @($index.resources | Where-Object { $_.'@type' -eq 'SearchQueryService' } | Select-Object -First 1)
if ($search.Count -ne 1) { throw 'NuGet service index is missing SearchQueryService.' }
$endpoint = [uri]$search[0].'@id'
if (!$endpoint.IsAbsoluteUri -or $endpoint.Scheme -ne 'https' -or !$endpoint.Host.EndsWith('.nuget.org', [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Unexpected NuGet search endpoint.'
}
$query = 'q=packageid%3AMicrosoft.Web.WebView2&take=10&prerelease=false&semVerLevel=2.0.0'
$searchResponse = Invoke-RestMethod -Uri ($endpoint.AbsoluteUri + '?' + $query) -MaximumRedirection 0 -TimeoutSec 20
Get-WebView2Review $pin $searchResponse
