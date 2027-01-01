@echo off
setlocal
title Connect Claude to Clip Studio
set "NODE=%LOCALAPPDATA%\ClipStudio\tools\node-v22.24.0-win-x64\node.exe"
if not exist "%NODE%" (
  echo.
  echo   Double-click "1 Start Clip Studio" first and wait until it opens.
  echo.
  pause
  exit /b 1
)
"%NODE%" "%~dp0windows\connect-claude.mjs"
pause
