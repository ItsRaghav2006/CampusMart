param(
    [Parameter(Mandatory)][ValidateSet('Backup','Restore')][string]$Action,
    [Parameter(Mandatory)][string]$Project,
    [Parameter(Mandatory)][string]$EnvironmentFile,
    [Parameter(Mandatory)][string]$BackupDirectory
)
$ErrorActionPreference = 'Stop'
if ($Project -notmatch '^campusmart[-a-z0-9]*$') { throw 'Specify a CampusMart Compose project' }
if ($Action -eq 'Restore' -and $Project -notmatch '^campusmart-restore-') { throw 'Choose a fresh campusmart-restore-* project' }
$env:BACKUP_DIR = [IO.Path]::GetFullPath($BackupDirectory)
$c = @('compose','--env-file',$EnvironmentFile,'-p',$Project,'-f','compose.yaml','-f','ops/recovery.yaml')
function Invoke-Compose { & docker @c @args; if ($LASTEXITCODE) { throw 'Compose recovery command failed' } }
if ($Action -eq 'Backup') {
    if (Test-Path $env:BACKUP_DIR) { throw 'Choose a new backup directory' }
    New-Item -ItemType Directory -Path $env:BACKUP_DIR | Out-Null
    $running = Invoke-Compose ps --services --status running
    if ('api' -notin $running) { throw 'Expected source API to be running' }
    Invoke-Compose stop api
    try { Invoke-Compose run --rm --no-deps recovery /scripts/backup.sh }
    finally { Invoke-Compose start api }
} else {
    if (!(Test-Path (Join-Path $env:BACKUP_DIR 'SHA256SUMS'))) { throw 'Missing archive manifest' }
    $existing = Invoke-Compose ps -a -q
    if ($existing) { throw 'Restore requires a fresh project' }
    Invoke-Compose up -d mongo
    Invoke-Compose run --rm mongo-init
    Invoke-Compose run --rm --no-deps recovery /scripts/restore.sh
}
