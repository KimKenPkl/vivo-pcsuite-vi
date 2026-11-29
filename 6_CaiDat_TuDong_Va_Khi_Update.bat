@echo off
setlocal
chcp 65001 >nul
echo KIEM TRA VIET HOA LUC DANG NHAP - KHONG TU DONG VA
echo 1. Dang ky kiem tra chi doc luc dang nhap
echo 2. Go tac vu cu/kiem tra
echo 0. Thoat
set /p "CHOICE=Chon [1/2/0]: "
if "%CHOICE%"=="1" goto install
if "%CHOICE%"=="2" goto remove
exit /b 0
:install
schtasks /create /tn "VivoPCSuite_AutoViPatch" /tr "powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"%~dp0core\task_check.ps1\"" /sc onlogon /f
set "RC=%errorlevel%"
goto done
:remove
schtasks /delete /tn "VivoPCSuite_AutoViPatch" /f
set "RC=%errorlevel%"
:done
echo Khong tu va phien ban vivo moi. Xem docs\CAP-NHAT.md.
pause
exit /b %RC%
