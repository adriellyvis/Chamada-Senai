$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

$config = Get-NetIPConfiguration |
  Where-Object {
    $_.NetAdapter.Status -eq 'Up' -and
    $_.InterfaceAlias -like 'Wi-Fi*' -and
    $_.IPv4DefaultGateway
  } |
  Select-Object -First 1

if (-not $config) {
  throw 'Nenhuma interface Wi-Fi ativa com gateway IPv4 foi encontrada.'
}

$ip = $config.IPv4Address |
  ForEach-Object { $_.IPAddress } |
  Where-Object { $_ -match '^(?:\d{1,3}\.){3}\d{1,3}$' } |
  Select-Object -First 1

if (-not $ip) {
  throw 'Não foi possível identificar um IPv4 válido da interface Wi-Fi.'
}

$octetos = $ip.Split('.')
if ($octetos.Count -ne 4 -or ($octetos | Where-Object { [int]$_ -lt 0 -or [int]$_ -gt 255 })) {
  throw "IPv4 inválido detectado: $ip"
}

$linhas = @(
  "EXPO_PUBLIC_API_URL=http://$ip`:8080",
  'EXPO_PUBLIC_API_PREFIX=',
  '',
  '# Biometria: vazio = usa automaticamente o mesmo IP da API na porta 5000.',
  'EXPO_PUBLIC_BIOMETRIA_URL=',
  'EXPO_PUBLIC_BIOMETRIA_VERIFICAR_PATH=/verificar-face'
)

Set-Content -Path '.env' -Value $linhas -Encoding Ascii
Write-Host "IP Wi-Fi detectado: $ip"
Write-Host "API configurada: http://$ip`:8080"
