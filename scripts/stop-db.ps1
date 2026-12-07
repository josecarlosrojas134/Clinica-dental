$ErrorActionPreference = "Stop"

$pgBin = "C:\Program Files\PostgreSQL\16\bin"
$dataDir = Join-Path $env:LOCALAPPDATA "denticare\pgdata"

if (-not (Test-Path "$pgBin\pg_ctl.exe")) {
    throw "No se encontró PostgreSQL 16 en '$pgBin'. Ajusta la ruta en este script."
}
if (-not (Test-Path $dataDir)) {
    throw "No existe el clúster en '$dataDir'."
}

& "$pgBin\pg_ctl.exe" status -D $dataDir *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Host "PostgreSQL no está en ejecución."
    exit 0
}

Write-Host "Deteniendo PostgreSQL..."
& "$pgBin\pg_ctl.exe" stop -D $dataDir -m fast
if ($LASTEXITCODE -ne 0) {
    throw "No se pudo detener PostgreSQL."
}

Write-Host "PostgreSQL detenido."
