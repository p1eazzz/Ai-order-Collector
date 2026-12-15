@echo off
setlocal
cd /d "%~dp0"
set "ORDER_NODE=node.exe"
where node.exe >nul 2>nul
if errorlevel 1 if exist ".data\node-path.txt" set /p ORDER_NODE=<".data\node-path.txt"
"%ORDER_NODE%" trial.mjs
if errorlevel 1 pause
