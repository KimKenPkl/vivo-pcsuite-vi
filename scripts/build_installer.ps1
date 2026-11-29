[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$version = (Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Version khong hop le.' }
$compiler = @(
    (Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'),
    (Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe')
) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $compiler) { throw 'Can .NET Framework 4.5+ C# compiler cua Windows.' }
foreach ($required in @('scripts\run_patch.ps1', 'docs\CAI-DAT.md', 'docs\CAP-NHAT.md')) {
    if (-not (Test-Path -LiteralPath (Join-Path $root $required))) { throw "Thieu tep bat buoc: $required" }
}

Push-Location $root
try {
    & node tools/validate.js
    if ($LASTEXITCODE) { throw 'Validate that bai.' }
    & npm test
    if ($LASTEXITCODE) { throw 'Unit test that bai.' }
} finally { Pop-Location }

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$dist = Join-Path $root 'dist'
New-Item -ItemType Directory -Path $dist -Force | Out-Null
$build = Join-Path $dist ('installer-build-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $build | Out-Null
$zipFile = Join-Path $build 'payload.zip'
$exe = Join-Path $dist "VivoSuite-VietHoa-$version.exe"
$temporaryExe = Join-Path $build 'VivoSuiteVi.exe'
$utf8 = New-Object Text.UTF8Encoding($false)

try {
    $files = [Collections.Generic.List[IO.FileInfo]]::new()
    foreach ($directory in @('core', 'tools', 'docs', 'scripts', 'tests')) {
        Get-ChildItem -LiteralPath (Join-Path $root $directory) -File -Recurse |
            Where-Object { $_.Extension -in '.js', '.json', '.md', '.ps1' } |
            ForEach-Object { $files.Add($_) }
    }
    Get-ChildItem -LiteralPath $root -File |
        Where-Object { $_.Name -eq 'LICENSE' -or $_.Name -in 'package.json','README.md','CHANGELOG.md','CONTRIBUTING.md' -or $_.Extension -eq '.bat' } |
        ForEach-Object { $files.Add($_) }

    $rows = [Collections.Generic.List[string]]::new()
    $zip = [IO.Compression.ZipFile]::Open($zipFile, [IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($file in ($files | Sort-Object FullName -Unique)) {
            $rel = $file.FullName.Substring($root.Length + 1).Replace('\', '/')
            if ($rel -match '(^|/)(node_modules|reports|_backup[^/]*|_vivo_vi_backup|_vi_backup)(/|$)' -or
                $rel -match '(?i)(^|/)(settings|config|credentials|auth)\.json$' -or
                $file.Name -match '\.(bak|tmp|orig)' -or $file.Length -gt 20MB) {
                throw "Khong dong goi tep nhay cam/ngoai pham vi: $rel"
            }
            $hash = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $file.FullName, $rel, [IO.Compression.CompressionLevel]::Optimal) | Out-Null
            $rows.Add($hash + "`t" + $rel)
        }
        $entry = $zip.CreateEntry('payload.sha256')
        $stream = $entry.Open()
        try {
            $bytes = $utf8.GetBytes(($rows -join "`n") + "`n")
            $stream.Write($bytes, 0, $bytes.Length)
        } finally { $stream.Dispose() }
    } finally { $zip.Dispose() }

    $compilerDir = Split-Path -Parent $compiler
    & $compiler /nologo /target:winexe /platform:anycpu /optimize+ /codepage:65001 `
        "/out:$temporaryExe" `
        "/win32manifest:$(Join-Path $root 'installer\app.manifest')" `
        "/resource:$zipFile,VivoPayload.zip" `
        /reference:System.dll /reference:System.Core.dll /reference:System.Windows.Forms.dll /reference:System.Drawing.dll `
        "/reference:$(Join-Path $compilerDir 'System.IO.Compression.dll')" `
        "/reference:$(Join-Path $compilerDir 'System.IO.Compression.FileSystem.dll')" `
        (Join-Path $root 'installer\Program.cs')
    if ($LASTEXITCODE -or -not (Test-Path -LiteralPath $temporaryExe)) { throw 'Bien dich EXE that bai.' }
    Move-Item -LiteralPath $temporaryExe -Destination $exe -Force
    $digest = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant()
    [IO.File]::WriteAllText($exe + '.sha256', $digest + '  ' + [IO.Path]::GetFileName($exe) + "`n", $utf8)
    Write-Output "EXE: $exe"
    Write-Output "SHA256: $digest"
    Write-Output 'Chua ky ma Authenticode. Can kiem nguon va SHA256 truoc khi chia se.'
    Write-Output 'Self-test: chay EXE voi --self-test (can UAC); chi kiem payload, khong sua ban cai.'
} finally {
    if (Test-Path -LiteralPath $build) { Remove-Item -LiteralPath $build -Recurse -Force }
}
