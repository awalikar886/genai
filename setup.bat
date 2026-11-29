@echo off
cd /d "%~dp0"
echo Installing backend...
call npm --prefix backend install
echo Installing frontend...
call npm --prefix frontend install
echo.
echo Setup complete. Now double-click start.bat
pause
