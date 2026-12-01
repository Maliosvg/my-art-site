@echo off
cd /d "%~dp0"
node scripts\blog-studio.mjs --open
if errorlevel 1 pause
