@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install the LTS version, then run this file again.
  echo https://nodejs.org
  pause
  exit /b 1
)
start "" http://localhost:8080
node server.js
pause
