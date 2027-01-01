@echo off
setlocal
title Start Clip Studio with Windows
set "APP=%LOCALAPPDATA%\ClipStudio\app"
set "LINK=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\Clip Studio.bat"
if exist "%LINK%" (
  del "%LINK%"
  echo.
  echo   Turned off: Clip Studio no longer starts with Windows.
  echo.
  pause
  exit /b
)
if not exist "%APP%\1 Start Clip Studio.bat" (
  echo.
  echo   Double-click "1 Start Clip Studio" first and wait until it opens.
  echo.
  pause
  exit /b 1
)
> "%LINK%" echo @start "" /min "%APP%\1 Start Clip Studio.bat"
echo.
echo   Done: Clip Studio now starts with Windows, so planned posts go out while
echo   the computer is on. Run this again to turn it off.
echo.
pause
