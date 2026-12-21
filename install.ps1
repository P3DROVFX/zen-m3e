#Requires -Version 5.1
<#
.SYNOPSIS
Install or refresh M3 Expressive in a closed Zen profile with Sine.
.EXAMPLE
.\install.ps1 -ProfilePath "$env:APPDATA\zen\Profiles\example" -Source '#8c4a00'
.EXAMPLE
.\install.ps1 -EnableScript
Also turns on Sine's sine.allow-unsafe-js, which the palette picker, album art and folder
previews need. It lets the scripts of ALL local Sine mods run, with full browser access.
.EXAMPLE
.\install.ps1 -Uninstall
#>
[CmdletBinding()]
param(
    [Alias('Profile')][string]$ProfilePath,
    [string]$Source,
    [switch]$NoFontDownload,
    [switch]$EnableScript,
    [switch]$Uninstall
)
$ErrorActionPreference = 'Stop'
$utf8 = [Text.UTF8Encoding]::new($false)
$id = 'm3-expressive'

function Test-SineProfile($Path) {
    (Test-Path -LiteralPath (Join-Path $Path 'chrome/JS/sine.sys.mjs') -PathType Leaf) -or
    (Test-Path -LiteralPath (Join-Path $Path 'chrome/sine-mods/mods.json') -PathType Leaf)
}

function Find-ZenProfiles {
    $root = Join-Path $env:APPDATA 'zen'
    $ini = Join-Path $root 'profiles.ini'
    if ([IO.File]::Exists($ini)) {
        foreach ($section in ([IO.File]::ReadAllText($ini) -split '(?m)^\[')) {
            if ($section -notmatch '^Profile\d+\]' -or $section -notmatch '(?m)^Path=(.+)$') { continue }
            $path = $Matches[1].Trim()
            if ($section -notmatch '(?m)^IsRelative=0\s*$') { $path = Join-Path $root $path }
            if (Test-SineProfile $path) { (Get-Item -LiteralPath $path).FullName }
        }
    }
    $profiles = Join-Path $root 'Profiles'
    if (Test-Path -LiteralPath $profiles -PathType Container) {
        foreach ($dir in Get-ChildItem -LiteralPath $profiles -Directory) {
            if (Test-SineProfile $dir.FullName) { $dir.FullName }
        }
    }
}

function Read-JsonFile($Path) {
    $options = @{}
    # Keep timestamps in other mods' metadata as strings on newer PowerShell.
    if ((Get-Command ConvertFrom-Json).Parameters.ContainsKey('DateKind')) { $options.DateKind = 'String' }
    ConvertFrom-Json -InputObject ([IO.File]::ReadAllText($Path)) @options
}

function Install-ModFont($Folder) {
    $file = Join-Path $Folder 'GoogleSansFlex.ttf'
    if ([IO.File]::Exists($file)) { return }
    $url = 'https://raw.githubusercontent.com/google/fonts/bd8f81ddb5c74d5c8897b36ad88b440266245103/ofl/googlesansflex'
    $hash = 'a9ac770798857d5e8ac593ced42b22e40a7c08cec98319f92b0eccc2783a77ba'
    $bundled = Join-Path $PSScriptRoot 'bundled-font/GoogleSansFlex.ttf'
    if ([IO.File]::Exists($bundled)) {
        if ((Get-FileHash -LiteralPath $bundled -Algorithm SHA256).Hash -ne $hash) { throw 'Bundled font checksum mismatch' }
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'bundled-font/OFL.txt') -Destination $Folder
        Copy-Item -LiteralPath $bundled -Destination $Folder
        return
    }
    if ($NoFontDownload) { return }
    $temp = "$file.download"
    try {
        Invoke-WebRequest -UseBasicParsing -TimeoutSec 30 -Uri "$url/GoogleSansFlex%5BROND%2Copsz%2Cslnt%2Cwdth%2Cwght%5D.ttf" -OutFile $temp
        if ((Get-FileHash -LiteralPath $temp -Algorithm SHA256).Hash -ne $hash) { throw 'Font checksum mismatch' }
        Invoke-WebRequest -UseBasicParsing -TimeoutSec 30 -Uri "$url/OFL.txt" -OutFile (Join-Path $Folder 'OFL.txt')
        [IO.File]::Move($temp, $file)
    } catch {
        Write-Warning "Using the fallback font. $($_.Exception.Message)"
    } finally {
        [IO.File]::Delete($temp)
    }
}

function New-ModPalette($Folder) {
    $exe = (Get-Command matugen -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source
    if (!$exe) { throw 'Install matugen 4 or omit -Source to keep the current palette.' }
    if ($Source -match '^#[0-9a-f]{6}$') {
        $arguments = @('color', 'hex', $Source)
    } elseif (Test-Path -LiteralPath $Source -PathType Leaf) {
        $arguments = @('image', (Get-Item -LiteralPath $Source).FullName, '--prefer', 'saturation')
    } else { throw 'Use -Source with an image path or a quoted #rrggbb colour.' }

    # Use a private config and forward slashes so TOML never interprets a drive path as escapes.
    $base = $Folder.Replace('\', '/').Replace('"', '\"')
    $config = Join-Path $Folder 'palette.toml'
    $toml = @"
[config]
[templates.zen-m3e]
input_path = "$base/matugen/zen-m3e.css"
output_path = "$base/colors.css"
"@
    [IO.File]::WriteAllText($config, $toml, $utf8)
    & $exe @arguments -c $config -m dark -q
    if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath (Join-Path $Folder 'colors.css'))) {
        throw 'Matugen could not generate the palette.'
    }
    [IO.File]::Delete($config)
}

if (Get-Process -Name zen,zen-browser -ErrorAction SilentlyContinue) { throw 'Close Zen before changing Sine mods.' }
if (!$ProfilePath) {
    $profiles = @(Find-ZenProfiles | Sort-Object -Unique)
    if (!$profiles.Count) { throw 'No Zen profile with Sine found. Install Sine, start Zen once, then close it or use -ProfilePath.' }
    if ($profiles.Count -gt 1) {
        $profiles | ForEach-Object { Write-Host $_ }
        throw 'Several Sine profiles found. Choose one with -ProfilePath.'
    }
    $ProfilePath = $profiles[0]
}
$ProfilePath = (Get-Item -LiteralPath $ProfilePath).FullName
if (!(Test-SineProfile $ProfilePath)) { throw "Sine is missing in $ProfilePath" }
$modsDir = Join-Path $ProfilePath 'chrome/sine-mods'
$target = Join-Path $modsDir $id
$registry = Join-Path $modsDir 'mods.json'
$mods = [pscustomobject]@{}
if ([IO.File]::Exists($registry)) {
    $mods = Read-JsonFile $registry
    if ($null -eq $mods -or $mods -isnot [pscustomobject]) { throw "Invalid Sine registry: $registry" }
}
$existing = Test-Path -LiteralPath $target
if ($existing) {
    $item = Get-Item -LiteralPath $target -Force
    if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $item.FullName -eq $PSScriptRoot) {
        throw "Refusing to replace a link or this checkout: $target"
    }
    if ((Read-JsonFile (Join-Path $target 'theme.json')).id -ne $id) { throw "Unrecognized folder: $target" }
}

if ($Uninstall) {
    if (!$existing -and !$mods.PSObject.Properties[$id]) { Write-Host 'Already uninstalled.'; return }
    $mods.PSObject.Properties.Remove($id)
} else {
    $theme = Read-JsonFile (Join-Path $PSScriptRoot 'theme.json')
    if ($theme.id -ne $id) { throw 'Unexpected theme ID.' }
    $enabled = $true
    if ($mods.PSObject.Properties[$id] -and $mods.$id.enabled -eq $false) { $enabled = $false }
    $theme | Add-Member -NotePropertyMembers @{ enabled = $enabled; origin = 'local' } -Force
    $mods | Add-Member -NotePropertyName $id -NotePropertyValue $theme -Force
}

# Stage on the profile volume. Keep the previous files and registry outside Sine's scan.
$backup = Join-Path $ProfilePath ('m3e-backups/' + [guid]::NewGuid().ToString('N'))
$stage = Join-Path $backup 'new'
$old = Join-Path $backup $id
$pending = Join-Path $backup 'pending.json'
[void][IO.Directory]::CreateDirectory($backup)
[void][IO.Directory]::CreateDirectory($modsDir)
try {
    if (!$Uninstall) {
        $fonts = Join-Path $stage 'fonts'
        [void][IO.Directory]::CreateDirectory($fonts)
        foreach ($name in 'theme.json','chrome.css','content.css','palettes.json','m3e.uc.js','README.md','LICENSE','NOTICE','matugen') {
            Copy-Item -LiteralPath (Join-Path $PSScriptRoot $name) -Destination $stage -Recurse
        }
        $prefs = Read-JsonFile (Join-Path $PSScriptRoot 'preferences.json')
        $prefs = @($prefs | Where-Object { $_.property -ne 'zen.widget.linux.transparency' })
        foreach ($pref in $prefs) {
            switch ($pref.property) {
                'm3e.scheme' {
                    $pref.defaultValue = 'system'
                    $pref.options[0].label = 'Follow the generated palette'
                }
                'm3e.page-radius' { $pref.label = 'Page corner radius, multiplied by the setting above' }
                'm3e.translucent' { $pref.label = 'Show the Windows 11 backdrop (choose Mica, Mica Alt or Acrylic in Zen Appearance)' }
                'm3e.translucent-popups' { $pref.label = 'Translucent menus when native popup backdrops are available' }
            }
        }
        [IO.File]::WriteAllText((Join-Path $stage 'preferences.json'), (ConvertTo-Json -InputObject $prefs -Depth 20), $utf8)
        foreach ($name in 'GoogleSansFlex.ttf','OFL.txt') {
            $previous = Join-Path $target "fonts/$name"
            if ([IO.File]::Exists($previous)) { Copy-Item -LiteralPath $previous -Destination $fonts }
        }
        Install-ModFont $fonts
        $palette = Join-Path $target 'colors.css'
        if ($Source) { New-ModPalette $stage }
        elseif ([IO.File]::Exists($palette)) { Copy-Item -LiteralPath $palette -Destination $stage }
        else { [IO.File]::WriteAllText((Join-Path $stage 'colors.css'), '/* Built-in palette. */', $utf8) }
    }
    [IO.File]::WriteAllText($pending, (ConvertTo-Json -InputObject $mods -Depth 100), $utf8)
    if ($existing) { [IO.Directory]::Move($target, $old) }
    try {
        if (!$Uninstall) { [IO.Directory]::Move($stage, $target) }
        if ([IO.File]::Exists($registry)) {
            [IO.File]::Replace($pending, $registry, (Join-Path $backup 'mods.json'))
        } else { [IO.File]::Move($pending, $registry) }
    } catch {
        if (!$Uninstall -and ![IO.Directory]::Exists($stage)) { [IO.Directory]::Move($target, $stage) }
        if ($existing) { [IO.Directory]::Move($old, $target) }
        throw
    }
} finally {
    if ([IO.Directory]::Exists($stage)) { [IO.Directory]::Delete($stage, $true) }
    [IO.File]::Delete($pending)
    if (![IO.Directory]::GetFileSystemEntries($backup).Length) { [IO.Directory]::Delete($backup) }
}
if ($Uninstall) { Write-Host "Removed $id from $ProfilePath" }
else {
    Write-Host "Installed $id in $ProfilePath. Open Settings > Sine > M3 Expressive."
    # Sine only runs the scripts of local mods, like this one, with this preference on.
    $prefs = Join-Path $ProfilePath 'prefs.js'
    $scriptOn = $false
    foreach ($file in $prefs, (Join-Path $ProfilePath 'user.js')) {
        if (![IO.File]::Exists($file)) { continue }
        $found = [regex]::Matches([IO.File]::ReadAllText($file), '(?m)^\s*user_pref\("sine\.allow-unsafe-js",\s*(true|false)\);')
        if ($found.Count) { $scriptOn = $found[$found.Count - 1].Groups[1].Value -eq 'true' }
    }
    if (!$scriptOn -and $EnableScript) {
        [IO.File]::AppendAllText($prefs, "`nuser_pref(`"sine.allow-unsafe-js`", true);`n", $utf8)
        Write-Host 'Scripts of all local Sine mods are now allowed (sine.allow-unsafe-js).'
    } elseif (!$scriptOn) {
        Write-Warning 'The mod script is off: no palette picker, album art or folder previews. Run again with -EnableScript to allow the scripts of ALL local Sine mods.'
    }
}
if ([IO.Directory]::Exists($backup)) { Write-Host "Backup: $backup" }
