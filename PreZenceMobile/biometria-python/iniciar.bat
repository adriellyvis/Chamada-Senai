@echo off
setlocal EnableExtensions
cd /d "%~dp0"
set "PY=.venv-prezence\Scripts\python.exe"
if not exist "%PY%" goto install
"%PY%" -c "import flask, flask_cors, cv2, numpy; assert hasattr(cv2, 'face')" >nul 2>&1
if errorlevel 1 goto install
goto start
:install
call instalar.bat
if errorlevel 1 goto failed
:start
netstat -ano -p TCP | findstr /R /C:":5000 .*LISTENING" >nul
if not errorlevel 1 goto occupied
echo === Iniciando biometria oficial do PreZence ===
echo Spring esperado: http://127.0.0.1:8080
echo Teste local: http://127.0.0.1:5000/status
echo Teste no celular: http://10.110.22.55:5000/status (IP atual informado)
echo Mantenha esta janela aberta.
"%PY%" -u app.py
if errorlevel 1 goto failed
pause
exit /b 0
:occupied
echo A porta 5000 ja esta ocupada. Verifique se o servidor correto esta rodando.
netstat -ano -p TCP | findstr :5000
curl.exe --max-time 5 http://127.0.0.1:5000/status
echo.
pause
exit /b 1
:failed
echo ERRO: a biometria nao iniciou. Envie a mensagem acima para diagnostico.
pause
exit /b 1
