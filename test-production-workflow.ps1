[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$Archive,
  [Parameter(Mandatory)][ValidatePattern('^[a-f0-9]{64}$')][string]$Sha256,
  [Parameter(Mandatory)][ValidateSet('Export','Restore')][string]$Phase
)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
if($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows' -or !$env:RUNNER_TEMP){
 throw 'Requires a disposable GitHub-hosted Windows runner.'
}
$profilePath=Join-Path ([Environment]::GetFolderPath([Environment+SpecialFolder]::LocalApplicationData)) 'Zentra Hub'
if(Test-Path -LiteralPath $profilePath){throw 'Expected a pristine production profile.'}
$archivePath=(Resolve-Path -LiteralPath $Archive).Path
if((Get-FileHash -LiteralPath $archivePath).Hash -ine $Sha256){throw 'Production ZIP checksum mismatch.'}
$root=Join-Path $env:RUNNER_TEMP ('hub-prod-workflow-'+[Guid]::NewGuid().ToString('N'))
Expand-Archive -LiteralPath $archivePath -DestinationPath $root
$exe=Join-Path $root 'Zentra Hub.exe'
if([Diagnostics.FileVersionInfo]::GetVersionInfo($exe).FileVersion -cne '0.1.1.0'){throw 'Unexpected production release.'}
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes,WindowsBase,System.Windows.Forms
$AE=[System.Windows.Automation.AutomationElement]
$T=[System.Windows.Automation.ControlType]
$always=[System.Windows.Automation.Condition]::TrueCondition
$tree=[System.Windows.Automation.TreeScope]::Descendants
$script:owned=$null
$fixture='CI synthetic project '+[Guid]::NewGuid().ToString('N').Substring(0,8)
$syntheticPass='Fixture'+[Guid]::NewGuid().ToString('N')
function Await([string]$label,[scriptblock]$probe,[int]$seconds=30) {
 $watch=[Diagnostics.Stopwatch]::StartNew()
 while($watch.Elapsed.TotalSeconds -lt $seconds){
   if($script:owned -and $script:owned.HasExited){throw 'Owned production app exited unexpectedly.'}
   $value=& $probe
   if($value){return $value}
   Start-Sleep -Milliseconds 240
 }
 throw ('Timed out: '+$label)
}
function Get-Window {
 $script:owned.Refresh()
 if($script:owned.MainWindowHandle -ne [IntPtr]::Zero -and $script:owned.MainWindowTitle -ceq 'Zentra Hub'){
   $AE::FromHandle($script:owned.MainWindowHandle)
 }
}
function Find-Control([string]$label,[string[]]$names,[string]$id,[object]$type) {
 Await $label {
   $window=Get-Window
   if($null -eq $window){return}
   $found=@($window.FindAll($tree,$always) | Where-Object {
       $cur=$_.Current
       (!$type -or $cur.ControlType -eq $type) -and $cur.IsEnabled -and !$cur.IsOffscreen -and
       (($id -and $cur.AutomationId -ceq $id) -or ($cur.Name -in $names))
   })
   if($found.Count -eq 1){return $found[0]}
   if($id){$exact=@($found | Where-Object {$_.Current.AutomationId -ceq $id});if($exact.Count -eq 1){return $exact[0]}}
   if($found.Count -gt 1 -and $label -eq 'Submit new project'){
      $modal=@($found | Where-Object {$_.Current.AutomationId -cne 'plus'})
      if($modal.Count -eq 1){return $modal[0]}
   }
   if($found.Count -gt 1){throw ('Ambiguous production UI target: '+$label)}
 }
}
function Click-Control([string]$label,[string[]]$names,[string]$id){
 $null=Await ('Invoke production control: '+$label) {
  $node=Find-Control $label $names $id $T::Button
  $p=$null
  try {
   if($node.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$p)){$p.Invoke();return $true}
   if($node.TryGetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern,[ref]$p)){$p.Toggle();return $true}
   if($node.TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern,[ref]$p)){$p.Select();return $true}
   $node.SetFocus()
   if(!$node.Current.HasKeyboardFocus){return $false}
   [System.Windows.Forms.SendKeys]::SendWait(' ')
   return $true
  } catch [System.Windows.Automation.ElementNotAvailableException] {return $false}
 }
}
function Set-Control($node,[string]$value){
 $p=$null
 if($node.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern,[ref]$p)){
   try {$p.SetValue($value);return} catch {if(!$node.Current.IsPassword){throw}}
 }
 if(!$node.Current.IsPassword){throw 'Text field lacks UI Automation ValuePattern.'}
 $node.SetFocus()
 [System.Windows.Forms.SendKeys]::SendWait($value)
}
function Start-Owned {
 $si=[Diagnostics.ProcessStartInfo]::new()
 $si.FileName=$exe
 $si.WorkingDirectory=$root
 $si.UseShellExecute=$false
 $script:owned=[Diagnostics.Process]::Start($si)
 if($null -eq $script:owned){throw 'Could not launch the production app.'}
 $null=Await 'Owned Zentra Hub window' {Get-Window}
}
function Stop-Owned {
 if(!$script:owned.CloseMainWindow() -or !$script:owned.WaitForExit(8000) -or $script:owned.ExitCode -ne 0){throw 'Owned app did not close gracefully.'}
 $script:owned.Dispose()
 $script:owned=$null
}
function New-Account([string]$name){
 Set-Control (Find-Control 'New-account username' @('Username') 'localUsername' $T::Edit) $name
 Set-Control (Find-Control 'New-account password' @('Password') 'authPassword' $T::Edit) $syntheticPass
 Set-Control (Find-Control 'New-account password confirmation' @('Confirm password') 'authConfirmation' $T::Edit) $syntheticPass
 Click-Control 'Create account' @('Create account') 'welcomeEnter'
 $null=Await 'Native local account commit' {Test-Path -LiteralPath (Join-Path $profilePath 'Oturum\admin.json') -PathType Leaf}
 $null=Find-Control 'Unlocked workspace' @('Accounting') 'ledgerLink' $T::Button
}
function Open-Ledger {
 Click-Control 'Accounting' @('Accounting') 'ledgerLink'
}
function Read-SeededBalance {
 $null=Await 'Recorded TRY balance shown in reopened production ledger' {
   $window=Get-Window
   if($null -eq $window){return $false}
   foreach($node in $window.FindAll($tree,$always)){
     $cur=$node.Current
     if(!$cur.IsOffscreen -and ($cur.Name -replace '[\s\u00A0\u202F]','') -match '^(?:₺|TRY|TL)120[.,]50$|^120[.,]50(?:₺|TRY|TL)$'){return $true}
   }
   $false
 }
}
$transfer=Join-Path $env:RUNNER_TEMP 'hub-synthetic-transfer'
$boardNames=@('projects.json','milestones.json','notes.json')
$dataNames=@($boardNames+@('Defter.json'))
try {
 if($Phase -ceq 'Export'){
  if(Test-Path -LiteralPath $transfer){throw 'Expected an unused synthetic transfer directory.'}
 Start-Owned
 New-Account 'ci-board-first'
 Write-Host 'PASS fresh local account via production UI.'
 Click-Control 'Sidebar add project' @('Add project') 'plus'
 Set-Control (Find-Control 'Project name' @('Project name') '' $T::Edit) $fixture
 # After dialog opening locate submit only within the modal (background may still expose "Add project").
 Click-Control 'Submit new project' @('Add project') ''
 $projectsFile=Join-Path $profilePath 'Data\Veri\projects.json'
 # Do not open the live data file while an atomic replacement may be pending.
 $null=Await 'Project opened in the production UI after native save' {
   $window=Get-Window
   if(!$window){return $false}
   foreach($node in $window.FindAll($tree,$always)){
     if(!$node.Current.IsOffscreen -and $node.Current.Name -ceq $fixture){return $true}
   }
   $false
 }
 Write-Host 'PASS synthetic project saved and opened via production UI.'
 Click-Control 'Local data' @('Local data','Local data and backups') ''
 Click-Control 'Create board backup' @('Create backup') ''
 $board=Await 'Production three-file backup' {
  $path=Join-Path $profilePath 'Data\Yedekler'
  if(Test-Path -LiteralPath $path){
    Get-ChildItem -LiteralPath $path -Directory | Where-Object {
     $p=$_.FullName
     (@('projects.json','milestones.json','notes.json').Where({Test-Path -LiteralPath (Join-Path $p $_) -PathType Leaf})).Count -eq 3
    } | Select-Object -First 1
  }
 }
 Write-Host 'PASS native board created a complete three-file backup.'
 Click-Control 'Close local data dialog' @('Close') ''
 Open-Ledger
 Click-Control 'Opening balance editor' @('Enter opening balance','Enter opening balances','Opening balance') ''
 $amount=Find-Control 'TRY opening balance' @('TRY','Turkish lira') '' $T::Edit
 Set-Control $amount '120.50'
 Click-Control 'Save opening balance' @('Save') ''
 $bookPath=Join-Path $profilePath 'Data\Muhasebe\Defter.json'
 Read-SeededBalance
 Write-Host 'PASS recorded synthetic TRY balance via production UI.'
 Click-Control 'Accounting settings tab' @('Settings') ''
 Click-Control 'Back up ledger' @('Back up ledger') ''
 $ledger=Await 'Production ledger backup written' {
  $path=Join-Path $profilePath 'Data\Muhasebe\Yedek'
  if(Test-Path -LiteralPath $path){Get-ChildItem -LiteralPath $path -File -Filter '*.json' | Select-Object -First 1}
 }
 Write-Host 'PASS native ledger backup file written.'
 Stop-Owned
 $savedBoard=Get-Content -LiteralPath $projectsFile -Raw | ConvertFrom-Json
 $savedLedger=Get-Content -LiteralPath $bookPath -Raw | ConvertFrom-Json
 if($fixture -cnotin $savedBoard.projects.name -or $savedLedger.opening.TRY -ne 12050){throw 'Expected synthetic state missing from the closed production profile.'}
  New-Item -ItemType Directory -Path $transfer | Out-Null
  foreach($n in $boardNames){
   Copy-Item -LiteralPath (Join-Path $board.FullName $n) -Destination (Join-Path $transfer $n)
  }
  Copy-Item -LiteralPath $ledger.FullName -Destination (Join-Path $transfer 'Defter.json')
  $backedBoard=Get-Content -LiteralPath (Join-Path $transfer 'projects.json') -Raw | ConvertFrom-Json
  $backedLedger=Get-Content -LiteralPath (Join-Path $transfer 'Defter.json') -Raw | ConvertFrom-Json
  if($fixture -cnotin $backedBoard.projects.name -or $backedLedger.opening.TRY -ne 12050){throw 'Synthetic backup contents differ from saved state.'}
  $hashes=[ordered]@{}
  foreach($n in $dataNames){$hashes[$n]=(Get-FileHash -LiteralPath (Join-Path $transfer $n)).Hash.ToLowerInvariant()}
  [ordered]@{schema=1;fixture=$fixture;balanceMinor=12050;archiveSha256=$Sha256;files=$hashes} | ConvertTo-Json -Depth 3 | Set-Content -LiteralPath (Join-Path $transfer 'proof.json') -Encoding UTF8
  Write-Output ('PASS public production ZIP '+$Sha256+': new account, project, TRY 120.50, and both backed-up states verified.')
 } else {
  $incoming=@(Get-ChildItem -LiteralPath $transfer -Force)
  $wanted=@($dataNames+@('proof.json'))
  if($incoming.Count -ne $wanted.Count -or @($incoming | Where-Object { $_.Name -cnotin $wanted -or $_.PSIsContainer -or ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) }).Count){
   throw 'Unexpected or unsafe diagnostic transfer files.'
  }
  $test=Get-Content -LiteralPath (Join-Path $transfer 'proof.json') -Raw | ConvertFrom-Json
  if($test.schema -ne 1 -or $test.fixture -cnotmatch '^CI synthetic project [a-f0-9]{8}$' -or $test.balanceMinor -ne 12050 -or $test.archiveSha256 -cne $Sha256 -or @($test.files.PSObject.Properties).Count -ne 4){throw 'Synthetic transfer receipt is invalid.'}
  foreach($n in $dataNames){
   if(!$test.files.PSObject.Properties[$n] -or (Get-FileHash -LiteralPath (Join-Path $transfer $n)).Hash -ine $test.files.PSObject.Properties[$n].Value){
    throw 'Verified source backup bytes changed before restore.'
   }
  }
  if(Test-Path -LiteralPath $profilePath){throw 'Second Windows runner is not a pristine application profile.'}
  $restoreBoard=Join-Path $profilePath 'Data\Veri'
  $restoreLedger=Join-Path $profilePath 'Data\Muhasebe'
  New-Item -ItemType Directory -Path $restoreBoard,$restoreLedger | Out-Null
  foreach($n in $boardNames){Copy-Item -LiteralPath (Join-Path $transfer $n) -Destination (Join-Path $restoreBoard $n)}
  Copy-Item -LiteralPath (Join-Path $transfer 'Defter.json') -Destination (Join-Path $restoreLedger 'Defter.json')
  $fixture=$test.fixture
  Start-Owned
  New-Account 'ci-board-restored'
  $null=Await 'Restored project visible in public production UI' {
   $window=Get-Window
   if(!$window){return $false}
   foreach($node in $window.FindAll($tree,$always)){
    if(!$node.Current.IsOffscreen -and $node.Current.Name -like ($fixture+'*')){return $true}
   }
   $false
  }
  Open-Ledger
  Read-SeededBalance
  Stop-Owned
  Write-Output ('PASS public production ZIP '+$Sha256+': separate fresh hosted Windows runner restored both verified backups and displayed the exact project and TRY 120.50.')
 }

} catch {
 Write-Warning $_.Exception.Message
 $window=$null
 if($script:owned -and !$script:owned.HasExited){$window=Get-Window}
 if($window){
   $window.FindAll($tree,$always) | ForEach-Object {
      $c=$_.Current
      if(!$c.IsOffscreen -and $c.ControlType -in @($T::Button,$T::Edit,$T::Text)){
       Write-Host ('UIA {0}: {1} ({2})' -f $c.ControlType.ProgrammaticName,$c.Name,$c.AutomationId)
      }
   }
 }
 throw
} finally {
 if($script:owned){
  if(!$script:owned.HasExited){$script:owned.Kill();$null=$script:owned.WaitForExit(5000)}
  $script:owned.Dispose()
 }
}
