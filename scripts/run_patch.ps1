[CmdletBinding()]
param(
    [ValidateSet('All','VClaw','Remote','Verify','Restore')]
    [string]$Mode = 'All',
    [string]$InstallDir = 'C:\Program Files (x86)\pcsuite',
    [switch]$Silent,
    [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding($false)
$root = Split-Path -Parent $PSScriptRoot
$node = $null
$oldRun = $env:ELECTRON_RUN_AS_NODE
$oldAsar = $env:ELECTRON_NO_ASAR

function Invoke-NodeScript([string]$relative, [string[]]$Arguments = @()) {
    & $script:node (Join-Path $root $relative) @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Buoc $relative that bai (ma $LASTEXITCODE). Xem thong bao phia tren." }
}

function Stop-UI {
    foreach ($name in @('pcsuite','VClaw','vivocontrol')) {
        foreach ($p in @(Get-Process -Name $name -ErrorAction SilentlyContinue)) {
            if ($p.Path -and $p.Path.StartsWith($InstallDir + '\', [StringComparison]::OrdinalIgnoreCase)) {
                Stop-Process -Id $p.Id -Force -ErrorAction Stop
                if (-not $p.WaitForExit(15000)) { throw "Khong the dong $name." }
            }
        }
    }
}

function Copy-Checked([string]$source, [string]$destination) {
    New-Item -ItemType Directory -Path (Split-Path -Parent $destination) -Force | Out-Null
    Copy-Item -LiteralPath $source -Destination $destination -Force
    if ((Get-FileHash -LiteralPath $source).Hash -ne (Get-FileHash -LiteralPath $destination).Hash) {
        throw 'Sao luu khong khop SHA-256. Da dung.'
    }
}

function Resolve-Node([string]$embeddedExe) {
    $trustedRoots = @($env:ProgramFiles, ${env:ProgramFiles(x86)}) |
        Where-Object { $_ } |
        ForEach-Object { [IO.Path]::GetFullPath($_).TrimEnd('\') }
    $candidates = @(
        (Join-Path $env:ProgramFiles 'nodejs\node.exe'),
        (Join-Path ${env:ProgramFiles(x86)} 'nodejs\node.exe')
    ) | Where-Object { $_ }
    $command = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($command) { $candidates += $command.Source }
    foreach ($candidate in ($candidates | Select-Object -Unique)) {
        if (-not (Test-Path -LiteralPath $candidate -PathType Leaf)) { continue }
        $item = Get-Item -LiteralPath $candidate
        if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { continue }
        $full = $item.FullName
        if ($trustedRoots | Where-Object { $full.StartsWith($_ + '\', [StringComparison]::OrdinalIgnoreCase) }) {
            return $full
        }
    }
    $env:ELECTRON_RUN_AS_NODE = '1'
    $env:ELECTRON_NO_ASAR = '1'
    return $embeddedExe
}

try {
    if ($InstallDir.IndexOfAny([char[]]@('"',"`r","`n")) -ge 0 -or -not [IO.Path]::IsPathRooted($InstallDir) -or $InstallDir.StartsWith('\\')) {
        throw 'Can duong dan cai dat tuyet doi tren o dia cuc bo.'
    }
    $InstallDir = [IO.Path]::GetFullPath($InstallDir).TrimEnd('\')
    $exe = Join-Path $InstallDir 'pcsuite.exe'
    $archive = Join-Path $InstallDir 'resources\app.asar'
    if (-not (Test-Path -LiteralPath $exe) -or -not (Test-Path -LiteralPath $archive)) { throw 'Khong tim thay vivo PC Suite.' }
    for ($p = Get-Item -LiteralPath $InstallDir; $p; $p = $p.Parent) {
        if (($p.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'Khong ho tro duong dan lien ket.' }
    }
    $version = (Get-Item -LiteralPath $exe).VersionInfo.FileVersion
    if ($version -notmatch '^7\.0\.6(?:\.0)?$') { throw "vivo $version chua duoc kiem chung; chi ho tro 7.0.6. Khong thay doi ban cai." }
    $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
        [Security.Principal.WindowsBuiltInRole]::Administrator)
    if (-not $isAdmin -and $Mode -ne 'Verify' -and -not $DryRun) {
        $arguments = '-NoProfile -ExecutionPolicy Bypass -File "' + $PSCommandPath + '" -Mode ' + $Mode +
            ' -InstallDir "' + $InstallDir + '"'
        if ($Silent) { $arguments += ' -Silent' }
        $shell = Join-Path ([Environment]::GetFolderPath('System')) 'WindowsPowerShell\v1.0\powershell.exe'
        $worker = Start-Process -FilePath $shell -ArgumentList $arguments -Verb RunAs -PassThru -Wait
        exit $worker.ExitCode
    }

    $node = Resolve-Node $exe
    $runtime = (& $node -p 'process.versions.node' 2>&1 | Out-String).Trim()
    if ($LASTEXITCODE -ne 0 -or $runtime -notmatch '^(1[6-9]|[2-9]\d)\.\d+\.\d+$') {
        throw 'Can Node.js 16+ hoac Node tich hop cua vivo. Khong tu tai them dependency.'
    }

    if ($Mode -eq 'Verify') {
        Invoke-NodeScript 'tools\verify_install.js' @($InstallDir)
        exit 0
    }
    if (-not $DryRun) { Stop-UI }
    if ($Mode -eq 'All') {
        $probe = "const a=require(process.argv[1]).openAsar(process.argv[2]);try{console.log(a.has('dist/electron/vi_runtime_l10n.js')?'patched':'original')}finally{a.close()}"
        $status = (& $node -e $probe (Join-Path $root 'tools\lib\asar.js') $archive | Out-String).Trim()
        if ($LASTEXITCODE -ne 0 -or $status -notin @('patched','original')) { throw 'Khong doc duoc app.asar.' }
        if ($status -eq 'patched') {
            Write-Output '[OK] App chinh da co runtime tieng Viet; khong va lap.'
        } elseif ($DryRun) {
            Write-Output '[DU KIEN] Sao luu va Viet hoa app chinh + Qt.'
        } else {
            $original = Join-Path $InstallDir '_backup\app.asar'
            if (-not (Test-Path -LiteralPath $original)) { Copy-Checked $archive $original }
            Copy-Checked $archive (Join-Path $InstallDir '_backup_auto\app.asar')
            Invoke-NodeScript 'core\patch_engine.js' @($InstallDir)
            $staged = Join-Path $InstallDir ('resources\app.asar.vi-' + [Guid]::NewGuid().ToString('N'))
            try {
                Copy-Checked (Join-Path $root 'core\app.asar.tmp') $staged
                [IO.File]::Replace($staged, $archive, $null)
            } finally {
                if (Test-Path -LiteralPath $staged) { Remove-Item -LiteralPath $staged -Force }
                Remove-Item -LiteralPath (Join-Path $root 'core\app.asar.tmp') -Force -ErrorAction SilentlyContinue
            }
        }
    }
    if ($Mode -eq 'Restore') {
        $original = Join-Path $InstallDir '_backup\app.asar'
        if (-not (Test-Path -LiteralPath $original)) { throw 'Khong co _backup\app.asar de khoi phuc app chinh.' }
        if (-not $DryRun) {
            $staged = Join-Path $InstallDir ('resources\app.asar.restore-' + [Guid]::NewGuid().ToString('N'))
            try {
                Copy-Checked $original $staged
                [IO.File]::Replace($staged, $archive, $null)
            } finally {
                if (Test-Path -LiteralPath $staged) { Remove-Item -LiteralPath $staged -Force }
            }
            foreach ($target in @(
                @('vivoScreen.exe','vivoScreen\vivoScreen.exe'),
                @('PCMode.exe','vivoScreen\PCMode.exe'),
                @('vCamera_core.dll','vivoCamera\vCamera_core.dll')
            )) {
                $backup = Join-Path $InstallDir ('_backup_mirror\' + $target[0])
                if (Test-Path -LiteralPath $backup) { Copy-Checked $backup (Join-Path $InstallDir $target[1]) }
            }
        }
    }
    $failed = 0
    foreach ($module in @(@('VClaw','core\vclaw\patch_vclaw.js'), @('vivoControl','core\vivocontrol\patch_vivocontrol.js'))) {
        if ($Mode -eq 'VClaw' -and $module[0] -ne 'VClaw') { continue }
        if ($Mode -eq 'Remote' -and $module[0] -ne 'vivoControl') { continue }
        if (-not (Test-Path -LiteralPath (Join-Path $InstallDir ($module[0] + '\resources\app.asar')))) {
            Write-Output ('[BO QUA] Module chua cai: ' + $module[0])
            continue
        }
        $argsForModule = @($InstallDir)
        if ($Mode -eq 'Restore') { $argsForModule += '--restore' }
        if ($DryRun) { $argsForModule += '--dry-run' }
        try { Invoke-NodeScript $module[1] $argsForModule }
        catch { $failed++; Write-Output ('[LOI] ' + $_.Exception.Message) }
    }
    if ($failed) { throw 'Chi hoan tat mot phan. Chay Kiem tra va xem cac loi phia tren.' }
    if (-not $DryRun -and $Mode -eq 'All') { Invoke-NodeScript 'tools\verify_install.js' @($InstallDir) }
    Write-Output '[HOAN TAT] Khong thay doi update, xac thuc hoac quyen dieu khien. Hay mo lai vivo bang bieu tuong thuong.'
    exit 0
} catch {
    Write-Output ('[LOI] ' + $_.Exception.Message)
    exit 1
} finally {
    $env:ELECTRON_RUN_AS_NODE = $oldRun
    $env:ELECTRON_NO_ASAR = $oldAsar
}
