$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Biometria = Join-Path $Root "Front_and_Prezence\biometria-python"
if ([string]::IsNullOrWhiteSpace($env:BIOMETRIA_SERVICE_KEY) -or $env:BIOMETRIA_SERVICE_KEY.Trim().Length -lt 32) {
    throw "Defina BIOMETRIA_SERVICE_KEY com o mesmo valor usado pelo backend."
}
Set-Location $Biometria

if (-not (Test-Path ".venv")) {
    py -m venv .venv
}

& ".\.venv\Scripts\python.exe" -m pip install -r requirements.txt
& ".\.venv\Scripts\python.exe" app.py
