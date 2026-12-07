$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Frontend = Join-Path $Root "Front_and_Prezence"
Set-Location $Frontend
py server_rede.py
