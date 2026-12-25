# Starts the AI service, backend and frontend locally (skipping any already running), then opens the app.
# Launched by the "Target GPA" desktop shortcut; each service runs in its own minimized window.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$appUrl = 'http://localhost:5173'

function Test-Port([int]$port) {
    # Check IPv4 and IPv6 separately (Vite listens on ::1 only)
    foreach ($address in [System.Net.IPAddress]::Loopback, [System.Net.IPAddress]::IPv6Loopback) {
        $client = New-Object System.Net.Sockets.TcpClient($address.AddressFamily)
        try {
            $client.Connect($address, $port)
            return $true
        } catch {
            # Not listening on this address family
        } finally {
            $client.Close()
        }
    }
    return $false
}

function Start-GpaService([string]$title, [int]$port, [string]$workDir, [string]$command) {
    if (Test-Port $port) {
        Write-Host "$title is already running on port $port"
        return
    }
    $script = "`$Host.UI.RawUI.WindowTitle = '$title'; Set-Location -LiteralPath '$workDir'; $command"
    Start-Process powershell.exe -WindowStyle Minimized -ArgumentList '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', $script
    Write-Host "Starting $title on port $port..."
}

# AI service: use the project venv when it has every dependency, otherwise the system Python
$aiDir = Join-Path $root 'ai-service'
$python = 'python'
$venvPython = Join-Path $aiDir '.venv\Scripts\python.exe'
if (Test-Path $venvPython) {
    try {
        & $venvPython -c 'import uvicorn, fastapi, httpx' 2>$null
        if ($LASTEXITCODE -eq 0) { $python = "& '$venvPython'" }
    } catch {
        # Venv is missing a dependency; keep the system Python
    }
}

Start-GpaService 'GPA AI Service' 8000 $aiDir "$python -m uvicorn main:app --port 8000"
Start-GpaService 'GPA Backend' 5046 (Join-Path $root 'backend') 'dotnet run --project src/AcademicGPA.API --launch-profile http'
Start-GpaService 'GPA Frontend' 5173 (Join-Path $root 'frontend') 'npm run dev'

# Open the browser once both the frontend and the backend accept connections (max ~3 minutes)
for ($i = 0; $i -lt 180; $i++) {
    if ((Test-Port 5173) -and (Test-Port 5046)) { break }
    Start-Sleep -Seconds 1
}
Start-Process $appUrl
