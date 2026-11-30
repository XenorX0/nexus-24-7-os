@echo off
echo ============================================
echo  NEXUS 24/7 - Windows (.exe) One-Click Build
echo ============================================
npm install
npm run build:exe
echo.
echo Done! Your installer .exe is inside the "dist" folder.
pause
