param(
    [Parameter(Mandatory)]
    [ValidateSet('disk', 'registry', 'fps', 'security', 'internet', 'winfix', 'repair', 'deep')]
    [string]$Phase
)

$ErrorActionPreference = 'Stop'
switch ($Phase) {
    'disk' {
        $drive = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='$env:SystemDrive'"
        if (-not $drive) { throw 'Windows drive information is unavailable.' }
        Write-Output ('Windows drive free space: {0:N2} GiB.' -f ($drive.FreeSpace / 1GB))
    }
    'registry' {
        $desktop = Get-ItemProperty -LiteralPath 'HKCU:\Control Panel\Desktop'
        Write-Output "Desktop registry settings reviewed. Menu delay: $($desktop.MenuShowDelay)."
    }
    'fps' {
        $gameMode = Get-ItemProperty -LiteralPath 'HKCU:\Software\Microsoft\GameBar' -ErrorAction SilentlyContinue
        $scheduling = Get-ItemProperty -LiteralPath 'HKLM:\SYSTEM\CurrentControlSet\Control\GraphicsDrivers'
        $mode = if ($null -eq $gameMode.AutoGameModeEnabled) { 'Windows default' } else { $gameMode.AutoGameModeEnabled }
        $gpu = if ($null -eq $scheduling.HwSchMode) { 'Windows default' } else { $scheduling.HwSchMode }
        Write-Output "Windows Game Mode: $mode. Hardware GPU scheduling setting: $gpu."
    }
    'security' {
        $defender = Get-MpComputerStatus
        if (-not $defender) { throw 'Microsoft Defender status is unavailable.' }
        Write-Output "Defender real-time protection: $($defender.RealTimeProtectionEnabled)."
        Get-NetFirewallProfile | ForEach-Object {
            Write-Output "$($_.Name) firewall enabled: $($_.Enabled)."
        }
    }
    'internet' {
        Get-NetAdapter | Where-Object Status -eq 'Up' | ForEach-Object {
            Write-Output "Connected adapter: $($_.Name), $($_.LinkSpeed)."
        }
        & ipconfig.exe /flushdns
        if ($LASTEXITCODE -ne 0) { throw "DNS cache flush exited with code $LASTEXITCODE." }
    }
    'deep' {
        $startup = @(Get-CimInstance Win32_StartupCommand)
        Write-Output "Windows reports $($startup.Count) startup command(s)."
    }
    default {
        & dism.exe /Online /Cleanup-Image /CheckHealth
        if ($LASTEXITCODE -ne 0) { throw "Windows component health check exited with code $LASTEXITCODE." }
        & sfc.exe /verifyonly
        if ($LASTEXITCODE -ne 0) { throw "System file verification exited with code $LASTEXITCODE. Review the console." }
    }
}
