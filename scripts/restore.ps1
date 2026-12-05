$ErrorActionPreference = 'Stop'
$description = 'PCTG Optimizer ' + [Guid]::NewGuid().ToString('N').Substring(0, 8)
Write-Output 'Creating a Windows restore point...'
Checkpoint-Computer -Description $description -RestorePointType MODIFY_SETTINGS
$point = Get-ComputerRestorePoint | Where-Object Description -eq $description | Select-Object -First 1
if (-not $point) {
    throw 'Windows did not list a new restore point. Check System Protection and whether Windows recently created a restore point.'
}
Write-Output "Verified restore point $($point.SequenceNumber): $description."
