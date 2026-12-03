@echo off
chcp 65001 >nul
cd /d "%~dp0"
title SELAH · Centro de mando

echo.
echo   ==============================================
echo              S E L A H   ·   4.0 Prototype
echo   ==============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo   [ERROR] Node.js no está instalado o no está en el PATH.
  echo   Descárgalo de https://nodejs.org  ^(versión LTS^)
  echo   Instálalo, reinicia esta ventana y vuelve a intentar.
  echo.
  pause
  exit /b 1
)

set "PORT=4173"
if exist ".env" (
  for /f "usebackq tokens=1,2 delims==" %%a in (".env") do (
    if /i "%%a"=="PORT" set "PORT=%%b"
  )
)

echo   Iniciando en:  http://127.0.0.1:%PORT%
echo   Para apagar:   Ctrl + C aquí, o detener.cmd
echo.
echo   La primera vez, escribe tu nombre real.
echo   La clave de ElevenLabs va en .env, nunca aquí.
echo.

start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://127.0.0.1:%PORT%'"

rem Supervisado: se recupera solo si el servidor cae y nunca abre una segunda instancia.
node supervisor.mjs
set "CODIGO=%ERRORLEVEL%"

echo.
if "%CODIGO%"=="2" (
  echo   SELAH ya estaba en marcha en esta carpeta: se abrió el navegador.
  echo   Para apagarlo usa detener.cmd.
  echo.
  timeout /t 5 >nul
  exit /b 0
)
if not "%CODIGO%"=="0" (
  echo   [SELAH se detuvo con código %CODIGO%]
  echo   Revisa el mensaje de arriba. Si el puerto está ocupado,
  echo   cambia PORT en el archivo .env.
  echo.
  pause
)
exit /b %CODIGO%
