@echo off
chcp 65001 >nul
cd /d "%~dp0"
title SELAH · Instalar arranque automático

echo.
echo   ==============================================
echo        S E L A H   ·   ARRANQUE AUTOMÁTICO
echo   ==============================================
echo.
echo   Agrega SELAH supervisado a la carpeta Inicio de tu
echo   usuario: arranca minimizado cada vez que entras a Windows.
echo   No pide permisos de administrador.
echo.

rem schtasks /SC ONLOGON exige administrador ("Acceso denegado"); la carpeta Inicio no.
set "INICIO=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
> "%INICIO%\SELAH Local.cmd" echo @start "SELAH" /min "%~dp0iniciar-supervisado.cmd"
if errorlevel 1 (
  echo   [ERROR] No se pudo escribir en la carpeta Inicio.
) else (
  echo   Listo: SELAH se iniciará al entrar a Windows.
  echo   Para quitarlo: ejecuta desinstalar-arranque.cmd
)
echo.
pause
