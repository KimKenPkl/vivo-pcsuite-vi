@echo off
setlocal
chcp 65001 >nul
set "SILENT="
if /I "%~1"=="--silent" set "SILENT=-Silent"
echo KHOI PHUC BAN GOC DA SAO LUU - luu cong viec trong vivo truoc khi tiep tuc.
if not defined SILENT pause
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\run_patch.ps1" -Mode Restore %SILENT%
set "RC=%errorlevel%"
if not defined SILENT pause
exit /b %RC%
