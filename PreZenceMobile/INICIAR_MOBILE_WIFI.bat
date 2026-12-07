@echo off
setlocal EnableExtensions
cd /d "%~dp0"

echo.
echo ==== PREZENCE MOBILE - CONFIGURACAO WIFI ====

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0configurar_wifi.ps1"
if errorlevel 1 (
  echo.
  echo ERRO: nao foi possivel configurar o IP Wi-Fi.
  echo Verifique se o computador esta conectado ao Wi-Fi.
  pause
  exit /b 1
)

echo.
echo Antes de abrir no celular, confirme que o backend Spring Boot esta rodando na porta 8080.
echo.

where npx >nul 2>&1
if errorlevel 1 (
  echo AVISO: npx nao foi encontrado.
  echo O arquivo .env foi atualizado, mas o Expo nao pode ser iniciado automaticamente.
  pause
  exit /b 0
)

REM Usa 8082 para evitar conflito com um Metro antigo preso na porta 8081.
call npx expo start -c --lan --port 8082
endlocal
