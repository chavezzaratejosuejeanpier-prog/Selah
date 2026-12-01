@echo off
chcp 65001 >nul
title SELAH · Quitar arranque automático

echo.
echo   Quitando la tarea "SELAH Local"...
schtasks /Delete /TN "SELAH Local" /F
if errorlevel 1 (
  echo   La tarea no existía o no se pudo borrar.
) else (
  echo   Listo: SELAH ya no se inicia solo.
)
echo.
pause
