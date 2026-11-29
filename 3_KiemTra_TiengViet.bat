@echo off
setlocal
chcp 65001 >nul
set "SILENT="
if /I "%~1"=="--silent" set "SILENT=-Silent"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\run_patch.ps1" -Mode Verify %SILENT%
set "RC=%errorlevel%"
if not defined SILENT pause
exit /b %RC%
