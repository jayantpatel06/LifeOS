@echo off
setlocal
cd /d "%~dp0frontend"
if not exist "node_modules\.bin\craco.cmd" (
  echo Install the frontend packages first with npm ci --legacy-peer-deps in frontend.
  pause
  exit /b 1
)
curl.exe --silent --fail --max-time 3 http://127.0.0.1:3011/ >nul 2>nul
if not errorlevel 1 (
  start "" "http://127.0.0.1:3011/today"
  exit /b 0
)
set "PORT=3011"
set "HOST=127.0.0.1"
echo LifeOS will open at http://127.0.0.1:3011/
echo Keep this window open while you use LifeOS.
call node_modules\.bin\craco.cmd start
if errorlevel 1 pause
