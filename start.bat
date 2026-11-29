@echo off
cd /d "%~dp0"
start "ShopAI Backend" cmd /k "cd backend && npm start"
timeout /t 4 >nul
start "ShopAI Frontend" cmd /k "cd frontend && npm run dev"
timeout /t 6 >nul
start http://localhost:5173
