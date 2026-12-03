@echo off
chcp 65001 >nul
cd /d "%~dp0"
title SELAH · Instalar arranque automático
echo.
echo   SELAH se iniciará al entrar a Windows en la bandeja del sistema,
echo   sin ventana de consola, y Ctrl+Alt+S lo abrirá desde cualquier aplicación.
echo   No pide permisos de administrador. Para otro atajo:
echo     powershell -ExecutionPolicy Bypass -File selah-bandeja.ps1 -Instalar -Atajo "Ctrl+Alt+J"
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0selah-bandeja.ps1" -Instalar
echo.
pause
