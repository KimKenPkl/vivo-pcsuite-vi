# Chi kiem tra, khong tu dong va hay dong ung dung khi dang nhap Windows.
$runner = Join-Path (Split-Path -Parent $PSScriptRoot) 'scripts\run_patch.ps1'
& $runner -Mode Verify -Silent
exit $LASTEXITCODE
