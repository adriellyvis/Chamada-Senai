@echo off
cd /d "%~dp0"
echo ==========================================
echo  PREZENCE - CORRIGIR \n VISIVEL
echo ==========================================
echo.
py CORRIGIR_TIPOGRAFIA_GLOBAL.py
if errorlevel 1 (
  python CORRIGIR_TIPOGRAFIA_GLOBAL.py
)
echo.
pause
