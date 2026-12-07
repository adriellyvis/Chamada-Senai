@echo off
setlocal
cd /d "%~dp0"
echo.
echo ==== DIAGNOSTICO PREZENCE QR - ETAPA 1 ====
echo Pasta do site: %CD%
echo.
if not exist "index.html" ( echo ERRO: index.html nao encontrado! & goto fim )
if not exist "style.css" ( echo ERRO: style.css nao encontrado! & goto fim )
if not exist "core\network-config.js" ( echo ERRO: core\network-config.js nao encontrado! & goto fim )
if not exist "core\qrcode-local.js" ( echo ERRO: core\qrcode-local.js nao encontrado! & goto fim )
if not exist "core\mobile-access.js" ( echo ERRO: core\mobile-access.js nao encontrado! & goto fim )
if not exist ".vscode\settings.json" ( echo ERRO: .vscode\settings.json nao encontrado! & goto fim )
findstr /c:"PREZENCE_QR_FIX_2_LIVESERVER_LAN" "index.html" >nul
if errorlevel 1 (echo ERRO: index.html antigo: nao contem a marca da correcao! & goto fim)
findstr /i /c:"qr-login.css" "index.html" >nul
if not errorlevel 1 ( echo ERRO: index.html ainda referencia CSS inexistente! & goto fim )
findstr /c:"/__prezence/network.json" "server_rede.py" >nul
if errorlevel 1 ( echo ERRO: rota de rede ausente em server_rede.py & goto fim )
echo OK: arquivos e referencias da correcao presentes.
if exist "biometria-python\app.py" echo ALERTA: esta pasta contem servico biometrico Python; o Live Server expoe seus arquivos na rede! Prefira executar INICIAR_PORTAL_REDE.bat.
echo.
echo Live Server local: http://127.0.0.1:5501/
echo Para testar o QR no celular, execute INICIAR_PORTAL_REDE.bat e abra a URL da rede exibida no terminal.
:fim
echo.
pause
