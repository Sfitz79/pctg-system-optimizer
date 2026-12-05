param(
    [string]$LocalAppData = [Environment]::GetFolderPath('LocalApplicationData')
)

$ErrorActionPreference = 'Stop'
if (-not $LocalAppData) { throw 'Windows did not report a local application data folder.' }
$temp = Join-Path $LocalAppData 'Temp'
if (-not (Test-Path -LiteralPath $temp -PathType Container)) {
    Write-Output 'The local temporary folder was not found. No files were removed.'
    return
}

$folder = Get-Item -LiteralPath $temp -Force
for ($directory = $folder; $directory; $directory = $directory.Parent) {
    if ($directory.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw 'The temporary folder or one of its parent folders is redirected. Cleanup stopped.'
    }
}

$cutoff = [DateTime]::UtcNow.AddDays(-7)
$removed = 0
$skipped = 0
[long]$bytes = 0
Write-Output 'Checking top-level .tmp and .temp files in the local temporary folder.'
foreach ($file in Get-ChildItem -LiteralPath $folder.FullName -File) {
    if ($file.Extension -notin '.tmp', '.temp' -or $file.CreationTimeUtc -ge $cutoff -or
        $file.LastWriteTimeUtc -ge $cutoff -or ($file.Attributes -band [IO.FileAttributes]::ReparsePoint)) { continue }
    try {
        $length = $file.Length
        Remove-Item -LiteralPath $file.FullName -ErrorAction Stop
        $removed++
        $bytes += $length
    } catch {
        $skipped++
    }
}
Write-Output "Removed $removed temporary file(s) totalling $bytes bytes. Could not remove $skipped eligible file(s)."
