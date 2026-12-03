@echo off
chcp 65001 >nul
title SELAH · Quitar arranque automático
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0selah-bandeja.ps1" -Desinstalar
rem Versiones anteriores usaban una tarea programada; se borra si existe.
schtasks /Delete /TN "SELAH Local" /F >nul 2>nul
echo.
pause
