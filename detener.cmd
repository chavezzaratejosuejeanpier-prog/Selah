@echo off
chcp 65001 >nul
cd /d "%~dp0"
title SELAH · Detener
rem Solo apaga el SELAH supervisado de ESTA carpeta (por su canal propio); no toca otros procesos de Node.js.
node supervisor.mjs --detener
echo.
timeout /t 4 >nul
