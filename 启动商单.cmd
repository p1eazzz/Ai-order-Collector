@echo off
setlocal
cd /d "%~dp0"
set "PORT=8787"
set "ORDER_NODE=node.exe"
where node.exe >nul 2>nul
if errorlevel 1 if exist ".data\node-path.txt" set /p ORDER_NODE=<".data\node-path.txt"
"%ORDER_NODE%" -e "fetch('http://127.0.0.1:8787/api/settings', {signal:AbortSignal.timeout(1500)}).then(r=>r.json()).then(x=>process.exit(x.mode==='local'?0:1)).catch(()=>process.exit(1))" >nul 2>nul
if not errorlevel 1 (
  start "" "http://127.0.0.1:8787/"
  exit /b
)
"%ORDER_NODE%" server.mjs --open
if errorlevel 1 pause
