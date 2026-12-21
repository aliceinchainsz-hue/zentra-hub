param([string]$Name='screen',[int]$Width=1440,[int]$Height=900,[string]$Scale='1',[string]$Scenario='metrics',[string]$Preview='preview')
$ErrorActionPreference='Stop'
$exe=Join-Path $PSScriptRoot "$Preview\Zentra Hub.exe"
$png=Join-Path $PSScriptRoot "$Name.png"
$params=@('--capture',"$Width","$Height",$Scale,('"' + $png + '"'))
if ($Scenario) { $params+=@('--scenario',('"'+(Join-Path $PSScriptRoot "$Scenario.js")+'"')) }
$proc=Start-Process -FilePath $exe -WindowStyle Hidden -PassThru -ArgumentList $params
if(-not $proc.WaitForExit(60000)){throw 'Timed out'}
if($proc.ExitCode -ne 0){
 if(Test-Path -LiteralPath "$png.error.txt"){Get-Content -LiteralPath "$png.error.txt"}
 throw "Exit $($proc.ExitCode)"
}
if($Scenario){Get-Content -LiteralPath "$png.json"}
Get-Item -LiteralPath $png | Select-Object Name, Length
