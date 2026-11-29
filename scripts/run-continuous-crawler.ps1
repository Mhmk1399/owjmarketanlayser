param([switch]$Install)

$ErrorActionPreference = 'Stop'
$projectDir = Split-Path -Parent $PSScriptRoot
if ($Install) {
    $taskName = 'Owj Market Continuous Crawler'
    $account = [Security.Principal.WindowsIdentity]::GetCurrent().Name
    $arguments = '-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + $PSCommandPath + '"'
    $action = New-ScheduledTaskAction -Execute (Get-Command powershell.exe).Source -Argument $arguments -WorkingDirectory $projectDir
    $logon = New-ScheduledTaskTrigger -AtLogOn -User $account
    $watchdog = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 2)
    $settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([timespan]::Zero) -MultipleInstances IgnoreNew `
        -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1)
    Register-ScheduledTask -TaskName $taskName -Action $action -Trigger @($logon, $watchdog) -Settings $settings `
        -User $account -RunLevel Limited -Force | Out-Null
    Start-ScheduledTask -TaskName $taskName
    return
}
$mutex = New-Object System.Threading.Mutex($false, 'Local\OwjMarketContinuousCrawler')
$ownsMutex = $false
try {
    try {
        $ownsMutex = $mutex.WaitOne(0)
    } catch [System.Threading.AbandonedMutexException] {
        $ownsMutex = $true
    }
    if (-not $ownsMutex) { return }
    Set-Location -LiteralPath $projectDir
    $nodeExe = (Get-Command node.exe -CommandType Application).Source
    while ($true) {
        & $nodeExe (Join-Path $PSScriptRoot 'start-continuous-crawler.mjs')
        Start-Sleep -Seconds 60
    }
} finally {
    if ($ownsMutex) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}
