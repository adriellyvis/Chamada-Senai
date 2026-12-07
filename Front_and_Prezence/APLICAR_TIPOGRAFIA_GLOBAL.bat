@echo off
cd /d "%~dp0"
echo ==========================================
echo  PREZENCE - APLICAR TIPOGRAFIA GLOBAL
echo ==========================================
echo.
py APLICAR_TIPOGRAFIA_GLOBAL.py
if errorlevel 1 (
  echo.
  echo Falha ao executar com "py". Tentando "python"...
  python APLICAR_TIPOGRAFIA_GLOBAL.py
)
echo.
pause
