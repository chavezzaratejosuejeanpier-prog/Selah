@echo off
chcp 65001 >nul
cd /d "%~dp0"
title SELAH · Supervisor 24/7

echo.
echo   ==============================================
echo        S E L A H   ·   MODO SUPERVISADO
echo   ==============================================
echo.
echo   SELAH se reinicia solo si se detiene o deja de
echo   responder. No abre el navegador automaticamente.
echo   Abre http://127.0.0.1:4173 para usar el panel.
echo   Para apagar: Ctrl + C
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo   [ERROR] Node.js no está instalado o no está en el PATH.
  pause
  exit /b 1
)

node supervisor.mjs
exit /b %ERRORLEVEL%
