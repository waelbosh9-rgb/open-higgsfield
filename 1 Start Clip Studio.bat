@echo off
setlocal
title Clip Studio
if not exist "%~dp0windows\setup.mjs" (
  echo.
  echo   Please unzip the whole folder first: right-click the zip file, choose
  echo   "Extract All", then open the new folder and double-click this again.
  echo.
  pause
  exit /b 1
)
set "STUDIO=%LOCALAPPDATA%\ClipStudio"
set "NODE_DIR=%STUDIO%\tools\node-v22.24.0-win-x64"
set "NODE_ZIP=%STUDIO%\tools\node.zip"
if exist "%NODE_DIR%\node.exe" goto run
echo.
echo   Getting Node.js, which runs the program (35 MB)...
if not exist "%STUDIO%\tools" mkdir "%STUDIO%\tools"
"%SystemRoot%\System32\curl.exe" -fL --retry 3 -o "%NODE_ZIP%" "https://nodejs.org/dist/v22.24.0/node-v22.24.0-win-x64.zip"
if errorlevel 1 goto nonet
"%SystemRoot%\System32\certutil.exe" -hashfile "%NODE_ZIP%" SHA256 | "%SystemRoot%\System32\findstr.exe" /i "4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366" >nul
if errorlevel 1 goto badfile
"%SystemRoot%\System32\tar.exe" -xf "%NODE_ZIP%" -C "%STUDIO%\tools"
if errorlevel 1 goto badfile
del "%NODE_ZIP%"
:run
"%NODE_DIR%\node.exe" "%~dp0windows\setup.mjs"
if errorlevel 1 pause
exit /b
:nonet
echo.
echo   Node.js could not be downloaded. Check your internet connection and try again.
pause
exit /b 1
:badfile
echo.
echo   The Node.js file arrived damaged. Please try again.
del "%NODE_ZIP%" 2>nul
pause
exit /b 1
