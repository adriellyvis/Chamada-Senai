@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo === Instalacao local da biometria PreZence ===
REM Ambiente separado para nao reutilizar um .venv copiado de outro PC.
set "VENV=.venv-prezence"
if exist "%VENV%\Scripts\python.exe" (
  "%VENV%\Scripts\python.exe" -c "import sys; print(sys.executable)"
  if not errorlevel 1 goto deps
)
where py >nul 2>&1
if errorlevel 1 goto fallback
for %%V in (3.13 3.14 3.12 3) do (
  py -%%V -c "import sys; print(sys.version)" >nul 2>&1
  if not errorlevel 1 (
    py -%%V -m venv "%VENV%"
    if not errorlevel 1 goto deps
  )
)
:fallback
where python >nul 2>&1
if errorlevel 1 goto noPython
python -m venv "%VENV%"
if errorlevel 1 goto failed
:deps
"%VENV%\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto failed
"%VENV%\Scripts\python.exe" -c "import flask, flask_cors, cv2, numpy; assert hasattr(cv2, 'face'), 'OpenCV sem modulo face'; print('OpenCV:', cv2.__version__)"
if errorlevel 1 goto failed
echo Dependencias verificadas com sucesso.
exit /b 0
:noPython
echo ERRO: Python nao encontrado. Instale Python 3.13 ou 3.14 e habilite o launcher py.
exit /b 1
:failed
echo ERRO: falha na instalacao. Confira a mensagem acima e a conexao com a internet.
exit /b 1
