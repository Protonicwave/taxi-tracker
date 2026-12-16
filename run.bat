@echo off
setlocal
cd /d "%~dp0app"

where npm >nul 2>nul || (echo Node.js is not installed. Get it from https://nodejs.org & pause & exit /b 1)

if not exist .env (
  copy .env.example .env >nul
  echo Created app\.env from app\.env.example. Fill in the Firebase web config
  echo from Firebase console ^> Project settings ^> Your apps, then run this again.
  pause
  exit /b 1
)

if not exist node_modules (
  call npm ci || (pause & exit /b 1)
)

call npm run dev -- --open
pause
