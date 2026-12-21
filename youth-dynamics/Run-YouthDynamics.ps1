param(
    [string]$Save,          # path or name of the save; default: the save you played last
    [switch]$DryRun,        # show what would change, write nothing
    [switch]$NoPause
)
# FM27 Youth Dynamics: applies the youth / potential rules to a saved game while Football Manager is closed.
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot

function Done($code) { if (-not $NoPause) { Write-Host ''; Read-Host 'Press Enter to close' | Out-Null }; exit $code }

# ---------------------------------------------------------------- find the save
$games = $null
$candidates = @(
    (Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Sports Interactive\Football Manager 27\games'),
    (Join-Path (Split-Path -Parent $here) 'games')
)
foreach ($c in $candidates) { if (Test-Path $c) { $games = $c; break } }
if ($Save) {
    if (-not (Test-Path $Save) -and $games) { $Save = Join-Path $games (($Save -replace '\.fm$', '') + '.fm') }
} else {
    $pref = Join-Path $env:LOCALAPPDATA 'Sports Interactive\Football Manager 27\Preferences\version 6\last_saved_game.xml'
    if (Test-Path $pref) { $m = [regex]::Match((Get-Content $pref -Raw), 'value="([^"]+\.fm)"'); if ($m.Success) { $Save = $m.Groups[1].Value -replace '/', '\' } }
    if (-not $Save -or -not (Test-Path $Save)) {
        if ($games) { $Save = (Get-ChildItem $games -Filter *.fm | Where-Object { $_.Name -notmatch 'backup' } | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName }
    }
}
if (-not $Save -or -not (Test-Path $Save)) { Write-Host "No save found. Run with -Save ""<path to your .fm file>""." -ForegroundColor Red; Done 1 }
$Save = (Resolve-Path $Save).Path
$name = [IO.Path]::GetFileNameWithoutExtension($Save)

# ---------------------------------------------------------------- FM must be closed
if (-not $DryRun -and (Get-Process -Name 'fm' -ErrorAction SilentlyContinue)) {
    Write-Host 'Football Manager is running. Save your game, quit to the desktop, then run this again.' -ForegroundColor Yellow
    Done 1
}

# ---------------------------------------------------------------- run
$stateDir = Join-Path $here 'state'; $repDir = Join-Path $here 'reports'; $bakDir = Join-Path $here 'backups'
New-Item -ItemType Directory -Force $stateDir, $repDir, $bakDir | Out-Null
$stamp = Get-Date -Format 'yyyy-MM-dd HHmmss'
if (-not $DryRun) {
    $bak = Join-Path $bakDir "$name $stamp.fm"
    Copy-Item $Save $bak
    # keep the 10 newest backups per save
    Get-ChildItem $bakDir -Filter "$name *.fm" | Sort-Object LastWriteTime -Descending | Select-Object -Skip 10 | Remove-Item -ErrorAction SilentlyContinue
    Write-Host "Backup: $bak"
}
if (-not ('YouthDynamics' -as [type])) {
    $src = Get-ChildItem (Join-Path $here 'src') -Filter *.cs | ForEach-Object { $_.FullName }
    Add-Type -Path $src -ReferencedAssemblies System.Core
}
Write-Host "Reading $name ... (takes about half a minute)"
$state = Join-Path $stateDir "$name.csv"
try {
    $report = [YouthDynamics]::Run($Save, (Join-Path $here 'config.ini'), $state, [bool]$DryRun)
} catch {
    Write-Host "Failed: $($_.Exception.InnerException.Message) $($_.Exception.Message)" -ForegroundColor Red
    if (-not $DryRun) { Write-Host "Your save was not changed (backup kept in $bakDir)." }
    Done 1
}
$repFile = Join-Path $repDir "$name $stamp$(if ($DryRun) { ' (dry run)' }).txt"
$report | Set-Content $repFile -Encoding UTF8
$lines = $report -split "`r?`n"
$lines | Where-Object { $_ -notmatch '^(PA|Club|Nation) ' } | ForEach-Object { Write-Host $_ }
Write-Host ''
Write-Host "Full list of changes: $repFile"
Done 0
