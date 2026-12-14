@echo off
title Nativus - Pediu. Chegou.
cd /d "%~dp0"
echo Iniciando o Nativus em http://localhost:3400 ...
start "" http://localhost:3400
python server.py
pause
