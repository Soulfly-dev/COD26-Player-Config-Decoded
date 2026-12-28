# One-time build setup on the maintainer's PC. Only the .ico belongs in the repo.
[CmdletBinding()]
param(
    [string] $Shortcut,
    [string] $Icon
)

$ErrorActionPreference = 'Stop'
if ($Icon -and $Shortcut) { throw 'Specify either -Shortcut or -Icon.' }
if (-not $Icon) {
    if (-not $Shortcut) {
        $folders = @([Environment]::GetFolderPath('DesktopDirectory'),
                     [Environment]::GetFolderPath('CommonDesktopDirectory')) | Sort-Object -Unique
        $links = @(foreach ($folder in $folders) {
            if ($folder -and (Test-Path -LiteralPath $folder -PathType Container)) {
                Get-ChildItem -LiteralPath $folder -File -Filter '*.lnk' |
                    Where-Object { $_.BaseName -match 'COD[\s_-]*26' }
            }
        })
        if ($links.Count -ne 1) {
            throw "Found $($links.Count) COD26 shortcuts. Specify -Shortcut with the editor .lnk path or -Icon with its .ico."
        }
        $Shortcut = $links[0].FullName
    }
    $link = Get-Item -LiteralPath $Shortcut
    if ($link.Extension -ne '.lnk') { throw 'Expected a Windows .lnk shortcut.' }
    $shell = New-Object -ComObject WScript.Shell
    $location = $shell.CreateShortcut($link.FullName).IconLocation
    $Icon = [Environment]::ExpandEnvironmentVariables(($location -replace ',\s*-?\d+\s*$', '').Trim().Trim('"'))
    if (-not $Icon -or [IO.Path]::GetExtension($Icon) -ne '.ico') {
        throw 'The shortcut has no separate .ico. Supply the original icon with -Icon.'
    }
    if (-not [IO.Path]::IsPathRooted($Icon)) { $Icon = Join-Path $link.DirectoryName $Icon }
}

$source = Get-Item -LiteralPath $Icon
if ($source.Extension -ne '.ico') { throw 'Expected an .ico file.' }
$bytes = [IO.File]::ReadAllBytes($source.FullName)
if ($bytes.Length -lt 22 -or [BitConverter]::ToUInt32($bytes, 0) -ne 65536 -or
    [BitConverter]::ToUInt16($bytes, 4) -eq 0) { throw 'Invalid Windows icon.' }

$target = Join-Path $PSScriptRoot 'COD26-Editor.ico'
if (Test-Path -LiteralPath $target) {
    if ((Get-FileHash -LiteralPath $source.FullName).Hash -ne (Get-FileHash -LiteralPath $target).Hash) {
        throw 'An icon with different contents already exists. Review it before replacing it.'
    }
} else {
    [IO.File]::Copy($source.FullName, $target)
}
Write-Output "Desktop icon verified at $target"
