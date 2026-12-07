@echo off
setlocal
cd /d "%~dp0"
echo === IPs atuais ===
ipconfig
echo === Porta 5000 ===
netstat -ano -p TCP | findstr :5000
echo === Python local ===
curl.exe --max-time 5 -i http://127.0.0.1:5000/status
echo.
echo === Python pelo IP Wi-Fi informado ===
curl.exe --max-time 5 -i http://10.110.22.55:5000/status
echo.
echo === Java local (403/404 tambem indica resposta HTTP) ===
curl.exe --max-time 5 -I http://127.0.0.1:8080/
echo.
echo Se o Python responde no PC mas nao no celular, verifique firewall/rede com a TI.
pause
