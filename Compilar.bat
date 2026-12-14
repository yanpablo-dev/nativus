@echo off
rem Compila a interface React (web\) para web\dist, usando o Node portatil em runtime\node.
cd /d "%~dp0web"
set "PATH=%~dp0runtime\node;%PATH%"
if not exist node_modules (
  echo Instalando dependencias...
  call npm install || goto erro
)
echo Compilando a interface...
call npm run build || goto erro
echo.
echo Pronto. Abra o Iniciar.bat.
pause
exit /b 0
:erro
echo.
echo A compilacao falhou. Veja as mensagens acima.
pause
exit /b 1
