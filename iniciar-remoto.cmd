@echo off
chcp 65001 >nul
cd /d "%~dp0"
title SELAH · Acceso remoto (túnel)

echo.
echo   ==============================================
echo        S E L A H   ·   ACCESO REMOTO
echo   ==============================================
echo.
echo   Este script expone tu SELAH local a través de un túnel
echo   seguro de Cloudflare. NO expone la base de datos ni tus
echo   claves: solo el puerto HTTP local.
echo.
echo   Requisito: descarga cloudflared.exe desde
echo   https://github.com/cloudflare/cloudflared/releases
echo   y colócalo en esta misma carpeta.
echo.

if not exist "cloudflared.exe" (
  echo   [ERROR] No encuentro cloudflared.exe en esta carpeta.
  echo   Descárgalo y vuelve a ejecutar este archivo.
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

echo   Iniciando túnel hacia http://127.0.0.1:%PORT%
echo   Copia la URL https://... que aparezca abajo en tu celular.
echo   Para apagar: Ctrl + C
echo.
cloudflared.exe tunnel --url http://127.0.0.1:%PORT%
pause
