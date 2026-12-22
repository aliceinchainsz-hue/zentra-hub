[CmdletBinding()]
param([string]$Sdk=(Join-Path $PSScriptRoot '.packages\WebView2'))
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$tag=[Guid]::NewGuid().ToString('N').Substring(0,10)
$base="qa-output\$tag"
foreach($lang in @('tr','en')) {
    $env:ZENTRA_HUB_QA_LANGUAGE=$lang
    $target="$base\$lang"
    .\build.ps1 -Test -OutDir $target -WebView2SdkPath $Sdk
    .\capture.ps1 -Name "qa-ui-$tag-$lang" -Preview $target -Scenario community-ui-locale-test
}
$env:ZENTRA_HUB_QA_LANGUAGE='tr'
$bridge="$base\bridge"
.\build.ps1 -Test -OutDir $bridge -WebView2SdkPath $Sdk
.\capture.ps1 -Name "qa-bridge-$tag" -Preview $bridge -Scenario community-bridge-test
.\capture.ps1 -Name "qa-reopen-$tag" -Preview $bridge -Scenario community-reopen-test
$cash="$base\cash"
.\build.ps1 -Test -OutDir $cash -WebView2SdkPath $Sdk
.\capture.ps1 -Name "qa-cash-$tag" -Preview $cash -Scenario community-cash-test
.\capture.ps1 -Name "qa-cash-reopen-$tag" -Preview $cash -Scenario community-cash-reopen-test
$cashCompact="$base\cash-compact"
.\build.ps1 -Test -OutDir $cashCompact -WebView2SdkPath $Sdk
.\capture.ps1 -Name "qa-cash-compact-$tag" -Preview $cashCompact -Scenario community-cash-test -Width 900 -Height 650 -Scale '1.25'
$visual="$base\visual"
.\build.ps1 -Test -OutDir $visual -WebView2SdkPath $Sdk
.\capture.ps1 -Name "qa-visual-$tag" -Preview $visual -Scenario community-visual-polish-test
$from=Join-Path $base 'tr\Test\Data'
$restore="$base\restore"
.\build.ps1 -Test -OutDir $restore -WebView2SdkPath $Sdk
$dest=Join-Path $restore 'Test\Data'
$sourceBoard=Get-ChildItem -LiteralPath (Join-Path $from 'Yedekler') -Directory | Select-Object -First 1
$sourceLedger=Get-ChildItem -LiteralPath (Join-Path $from 'Muhasebe\Yedek') -File -Filter '*.json' | Select-Object -First 1
if (!$sourceBoard -or !$sourceLedger) { throw 'Missing test snapshots.' }
New-Item -ItemType Directory -Path (Join-Path $dest 'Veri'),(Join-Path $dest 'Muhasebe') | Out-Null
foreach($n in @('projects.json','milestones.json','notes.json')) {
    Copy-Item -LiteralPath (Join-Path $sourceBoard.FullName $n) -Destination (Join-Path $dest "Veri\$n")
}
Copy-Item -LiteralPath $sourceLedger.FullName -Destination (Join-Path $dest 'Muhasebe\Defter.json')
.\capture.ps1 -Name "qa-restore-$tag" -Preview $restore -Scenario community-restore-test
Remove-Item Env:\ZENTRA_HUB_QA_LANGUAGE
