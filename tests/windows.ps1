# Offline smoke test. All profiles and backups live under a private temporary root.
$ErrorActionPreference = 'Stop'
$installer = Join-Path (Split-Path $PSScriptRoot) 'install.ps1'
$previousRoot = $env:APPDATA
$root = Join-Path ([IO.Path]::GetTempPath()) ("M3E " + [guid]::NewGuid().ToString('N'))
$env:APPDATA = $root
$running = $false
function Get-Process { if ($running) { 'zen' } }
function Assert-True($Value, $Message) { if (!$Value) { throw $Message } }
function Assert-Fails([scriptblock]$Operation) {
    try { & $Operation } catch { return }
    throw "Expected failure: $Operation"
}
try {
    $zen = Join-Path $root 'zen'
    $first = Join-Path $zen ("Profiles/Zo" + [char]0xeb + " test")
    $second = Join-Path $root 'external profile'
    $mods = Join-Path $first 'chrome/sine-mods'
    $target = Join-Path $mods 'm3-expressive'
    $registry = Join-Path $mods 'mods.json'
    [void][IO.Directory]::CreateDirectory($mods)
    [IO.File]::WriteAllText($registry, '{"other":{"version":"1.0","enabled":true,"list":[1,2]}}')
    [IO.File]::WriteAllText((Join-Path $zen 'profiles.ini'), "[Profile0]`r`nIsRelative=1`r`nPath=Profiles/Zo$([char]0xeb) test`r`n")
    $running = $true
    Assert-Fails { & $installer -NoFontDownload }
    $running = $false
    & $installer -NoFontDownload
    $installed = [IO.File]::ReadAllText($registry) | ConvertFrom-Json
    Assert-True ($installed.'m3-expressive'.origin -eq 'local') 'Sine registration missing'
    Assert-True ($installed.other.list[1] -eq 2) 'Other mod changed'
    $prefs = [IO.File]::ReadAllText((Join-Path $target 'preferences.json')) | ConvertFrom-Json
    Assert-True ($prefs.property -notcontains 'zen.widget.linux.transparency') 'Linux option leaked'
    Assert-True (($prefs | Where-Object property -eq 'm3e.scheme').defaultValue -eq 'system') 'Wrong scheme'
    foreach ($name in 'm3e.uc.js','chrome.css','content.css','palettes.json','matugen/zen-m3e.css') {
        Assert-True ([IO.File]::Exists((Join-Path $target $name))) "Missing $name"
    }
    $palette = Join-Path $target 'colors.css'
    $font = Join-Path $target 'fonts/GoogleSansFlex.ttf'
    [IO.File]::WriteAllText($palette, 'custom')
    [IO.File]::WriteAllText($font, 'font')
    $installed.'m3-expressive'.enabled = $false
    [IO.File]::WriteAllText($registry, ($installed | ConvertTo-Json -Depth 20))
    & $installer -NoFontDownload
    Assert-True ([IO.File]::ReadAllText($font) -eq 'font') 'Font lost'
    Assert-True ([IO.File]::ReadAllText($palette) -eq 'custom') 'Palette lost'
    Assert-True (([IO.File]::ReadAllText($registry) | ConvertFrom-Json).'m3-expressive'.enabled -eq $false) 'Disabled mod re-enabled'
    $saved = [IO.File]::ReadAllText($registry)
    Assert-Fails { & $installer -NoFontDownload -Source (Join-Path $root 'missing.png') }
    Assert-True (([IO.File]::ReadAllText($registry) -eq $saved) -and ([IO.File]::ReadAllText($palette) -eq 'custom')) 'Failed update modified installation'
    [IO.File]::WriteAllText($registry, '{')
    Assert-Fails { & $installer -NoFontDownload }
    Assert-True ([IO.File]::ReadAllText($registry) -eq '{') 'Malformed registry overwritten'
    [IO.File]::WriteAllText($registry, $saved)
    [void][IO.Directory]::CreateDirectory((Join-Path $second 'chrome/JS'))
    [IO.File]::WriteAllText((Join-Path $second 'chrome/JS/sine.sys.mjs'), '')
    [IO.File]::AppendAllText((Join-Path $zen 'profiles.ini'), "[Profile1]`r`nIsRelative=0`r`nPath=$second`r`n")
    Assert-Fails { & $installer -NoFontDownload }
    & $installer -ProfilePath $second -NoFontDownload
    Assert-True ([IO.File]::Exists((Join-Path $second 'chrome/sine-mods/mods.json'))) 'New registry missing'
    $prefs = Join-Path $first 'prefs.js'
    Assert-True (![IO.File]::Exists($prefs) -or [IO.File]::ReadAllText($prefs) -notmatch 'allow-unsafe-js') 'Script enabled without asking'
    & $installer -ProfilePath $first -NoFontDownload -EnableScript
    & $installer -ProfilePath $first -NoFontDownload -EnableScript
    Assert-True ([regex]::Matches([IO.File]::ReadAllText($prefs), 'user_pref\("sine\.allow-unsafe-js", true\);').Count -eq 1) 'Script preference wrong'
    & $installer -ProfilePath $first -Uninstall
    $removed = [IO.File]::ReadAllText($registry) | ConvertFrom-Json
    Assert-True ($removed.other.enabled -and !$removed.'m3-expressive' -and ![IO.Directory]::Exists($target)) 'Uninstall failed'
    Assert-True ([bool](Get-ChildItem -LiteralPath (Join-Path $first 'm3e-backups') -Recurse -Filter 'colors.css')) 'Backup missing'
    Write-Host 'Windows installer checks passed.'
} finally {
    $env:APPDATA = $previousRoot
    if ([IO.Directory]::Exists($root)) { [IO.Directory]::Delete($root, $true) }
}
