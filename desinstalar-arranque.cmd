@echo off
chcp 65001 >nul
title SELAH · Quitar arranque automático

echo.
echo   Quitando SELAH del inicio de Windows...
set "ACCESO=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\SELAH Local.cmd"
if exist "%ACCESO%" (
  del "%ACCESO%"
  echo   Listo: SELAH ya no se inicia solo.
) else (
  echo   No estaba instalado.
)
rem Versiones anteriores usaban una tarea programada; se borra si existe.
schtasks /Delete /TN "SELAH Local" /F >nul 2>nul
echo   SELAH sigue encendido si ya estaba en marcha: para apagarlo usa detener.cmd.
echo.
pause
