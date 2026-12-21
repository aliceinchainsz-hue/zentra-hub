[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Archive,
    [Parameter(Mandatory)][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$Sha256,
    [Parameter(Mandatory)][ValidatePattern('^[0-9]+[.][0-9]+[.][0-9]+[.]0$')][string]$FileVersion
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

# A production process uses the normal Windows user profile. Never run this
# smoke test on a developer/operator workstation or a persistent runner.
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows') {
    throw 'Production startup smoke requires a disposable GitHub-hosted Windows runner.'
}
$profile = Join-Path ([Environment]::GetFolderPath([Environment+SpecialFolder]::LocalApplicationData)) 'Zentra Hub'
if (Test-Path -LiteralPath $profile) { throw 'Expected a brand-new Windows app profile.' }

$source = (Resolve-Path -LiteralPath $Archive).Path
if ((Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ine $Sha256) { throw 'Archive SHA-256 mismatch.' }
$target = Join-Path $env:RUNNER_TEMP ('zentra-hub-startup-' + [Guid]::NewGuid().ToString('N'))
Expand-Archive -LiteralPath $source -DestinationPath $target
$exe = Join-Path $target 'Zentra Hub.exe'
if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) { throw 'Missing production executable.' }
if ([Diagnostics.FileVersionInfo]::GetVersionInfo($exe).FileVersion -cne $FileVersion) { throw 'Unexpected production executable version.' }

$launch = [Diagnostics.ProcessStartInfo]::new()
$launch.FileName = $exe
$launch.WorkingDirectory = $target
$launch.UseShellExecute = $false
# The real native window is intentionally opened only on the disposable test desktop.
$process = [Diagnostics.Process]::Start($launch)
if ($null -eq $process) { throw 'Could not start the production executable.' }
try {
    $lock = Join-Path $profile 'Oturum\auth.lock'
    $account = Join-Path $profile 'Oturum\admin.json'
    $webview = Join-Path $profile 'WebView'
    $ready = $false
    $wait = [Diagnostics.Stopwatch]::StartNew()
    while ($wait.Elapsed.TotalSeconds -lt 45) {
        $process.Refresh()
        if ($process.HasExited) { throw "Production executable exited during startup (exit $($process.ExitCode))." }
        if (Test-Path -LiteralPath $account) { throw 'Unexpected pre-existing or generated account.' }
        # The native host creates auth.lock only after the loaded WebView page
        # requests authStatus. The smoke check never fills or submits the form.
        if ($process.MainWindowHandle -ne [IntPtr]::Zero -and
            $process.MainWindowTitle -eq 'Zentra Hub' -and
            (Test-Path -LiteralPath $webview -PathType Container) -and
            (Test-Path -LiteralPath $lock -PathType Leaf)) {
            $ready = $true
            break
        }
        Start-Sleep -Milliseconds 250
    }
    if (-not $ready) { throw 'Native main window and first-run WebView authentication bridge did not become ready in 45 seconds.' }
    if (-not $process.CloseMainWindow()) { throw 'Could not close the owned native window.' }
    if (-not $process.WaitForExit(8000)) { throw 'Owned production process did not exit after its window closed.' }
    if ($process.ExitCode -ne 0) { throw "Production executable exited with code $($process.ExitCode)." }
    if (Test-Path -LiteralPath $account) { throw 'Startup must not create credentials.' }
    Write-Output "Verified production $($FileVersion): clean Windows profile, exact ZIP SHA-256, native window, first-run WebView bridge and graceful exit."
} finally {
    if (-not $process.HasExited) {
        $process.Kill()
        $null = $process.WaitForExit(5000)
    }
    $process.Dispose()
}
