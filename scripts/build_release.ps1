[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$version = (Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Version khong hop le.' }
Push-Location $root
try {
    & node tools/validate.js
    if ($LASTEXITCODE) { throw 'Validate that bai.' }
    & npm test
    if ($LASTEXITCODE) { throw 'Test that bai.' }
} finally { Pop-Location }
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$dist = Join-Path $root 'dist'
New-Item -ItemType Directory -Path $dist -Force | Out-Null
$target = Join-Path $dist "vivo-pcsuite-vi-v$version-source.zip"
$temporary = Join-Path $dist ('source-' + [Guid]::NewGuid().ToString('N') + '.zip')
$archive = [IO.Compression.ZipFile]::Open($temporary, [IO.Compression.ZipArchiveMode]::Create)
try {
    Get-ChildItem -LiteralPath $root -File -Recurse -Force |
        Where-Object { $_.FullName.Substring($root.Length + 1) -notmatch '(^|\\)(dist|\.git|node_modules|reports|_backup[^\\]*|_vivo_vi_backup|_vi_backup)(\\|$)' } |
        Where-Object { $_.Extension -in '.js','.json','.md','.ps1','.bat','.yml','.cs','.manifest' -or $_.Name -in 'LICENSE','.gitignore','.editorconfig' } |
        Sort-Object FullName | ForEach-Object {
            $rel = $_.FullName.Substring($root.Length + 1).Replace('\','/')
            if ($rel -match '(?i)(^|/)(settings|config|credentials|auth)\.json$') { throw "Tep nhay cam: $rel" }
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $_.FullName, "vivo-pcsuite-vi/$rel", [IO.Compression.CompressionLevel]::Optimal) | Out-Null
        }
} finally { $archive.Dispose() }
Move-Item -LiteralPath $temporary -Destination $target -Force
$sha = (Get-FileHash -LiteralPath $target).Hash.ToLowerInvariant()
[IO.File]::WriteAllText($target + '.sha256', $sha + '  ' + [IO.Path]::GetFileName($target) + "`n", (New-Object Text.UTF8Encoding($false)))
Write-Output "ZIP: $target"
Write-Output "SHA256: $sha"
