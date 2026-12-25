# Stops the locally running AI service, backend and frontend started by start-local.ps1.

foreach ($port in 8000, 5046, 5173) {
    $owners = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($processId in $owners) {
        Stop-Process -Id $processId -Force -ErrorAction SilentlyContinue
        Write-Host "Stopped process $processId on port $port"
    }
}

# Close the minimized service windows left behind
Get-Process powershell -ErrorAction SilentlyContinue |
    Where-Object { $_.MainWindowTitle -like 'GPA *' } |
    Stop-Process -Force -ErrorAction SilentlyContinue
