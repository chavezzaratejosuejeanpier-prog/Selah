@echo off
setlocal
cd /d "%~dp0.."
node "%~dp0preparar-demo.mjs"
echo.
echo Abre SELAH Demo en: http://127.0.0.1:4174/?dev=1
echo Cuenta: Ana Torres ^| PIN: 1234 ^| datos 100%% sinteticos
start "" "http://127.0.0.1:4174/?dev=1"
endlocal
