@echo off
chcp 65001 >nul
cd /d "%~dp0"
title SELAH · Instalar arranque automático

echo.
echo   ==============================================
echo        S E L A H   ·   ARRANQUE AUTOMÁTICO
echo   ==============================================
echo.
echo   Crea una tarea de Windows que inicia SELAH
echo   supervisado cada vez que inicias sesión.
echo   No pide permisos de administrador.
echo.

where schtasks >nul 2>nul
if errorlevel 1 (
  echo   [ERROR] No encontré schtasks.exe en este Windows.
  pause
  exit /b 1
)

schtasks /Create /TN "SELAH Local" /TR "\"%~dp0iniciar-supervisado.cmd\"" /SC ONLOGON /RL LIMITED /F
if errorlevel 1 (
  echo.
  echo   [ERROR] No se pudo crear la tarea. Revisa permisos o
  echo   ejecuta este archivo desde tu usuario habitual.
) else (
  echo.
  echo   Listo: SELAH se iniciará al entrar a Windows.
  echo   Para quitarlo: ejecuta desinstalar-arranque.cmd
)
echo.
pause
