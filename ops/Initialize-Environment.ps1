param([string]$Path='.env.production',[Parameter(Mandatory)][string]$Origin,[string]$CampusDomain,[int]$Port=8186)
$ErrorActionPreference = 'Stop'
if (Test-Path $Path) { throw 'Choose a new private environment file' }
if ((Split-Path -Leaf $Path) -notmatch '^\.env\.(?!example$)[a-zA-Z0-9-]+$') { throw 'Use an ignored .env.* filename' }
if ($Origin -notmatch '^https://[a-zA-Z0-9.-]+(:[0-9]+)?$') { throw 'Invalid origin' }
$lines = foreach ($key in 'MONGO_ROOT_PASSWORD','MONGO_APP_PASSWORD','JWT_SECRET','DISCOVERY_TOKEN','GRAFANA_PASSWORD') {
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    "$key=" + [BitConverter]::ToString($bytes).Replace('-','').ToLowerInvariant()
}
$lines += "APP_ORIGIN=$Origin","WEB_PORT=$Port","MAIL_MODE=disabled"
[IO.File]::WriteAllLines([IO.Path]::GetFullPath($Path),[string[]]$lines)
