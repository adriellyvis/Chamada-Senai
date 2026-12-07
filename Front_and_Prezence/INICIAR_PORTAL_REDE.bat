@echo off
setlocal
cd /d "%~dp0"
echo.
echo [PREZENCE] Abrindo o portal automaticamente na porta 5500...
echo [PREZENCE] Nao feche esta janela enquanto usar o QR no celular.
echo [PREZENCE] O Live Server da porta 5501 nao e necessario.
echo.
where py >nul 2>&1
if not errorlevel 1 (
  py -3 server_rede.py
) else (
  python server_rede.py
)
if errorlevel 1 (
  echo.
  echo [ERRO] Nao foi possivel iniciar o portal. Confira a mensagem acima.
  pause
)
