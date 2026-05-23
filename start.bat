@echo off
echo ============================================
echo   DM Dad - Opening AdsPower Browsers
echo ============================================
echo.

REM Check if node_modules exists, install if not
IF NOT EXIST "node_modules" (
    echo First time setup - installing dependencies...
    echo.
    npm install
    echo.
)

node open-browsers.js

echo.
echo Done! You can close this window.
pause
