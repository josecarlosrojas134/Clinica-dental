$ErrorActionPreference = "Stop"

$pgBin = "C:\Program Files\PostgreSQL\16\bin"
$dataDir = Join-Path $env:LOCALAPPDATA "denticare\pgdata"
$logFile = Join-Path $env:LOCALAPPDATA "denticare\pg.log"

if (-not (Test-Path $pgBin)) {
    throw "No se encontró PostgreSQL 16 en '$pgBin'. Ajusta la ruta en este script."
}
if (-not (Test-Path $dataDir)) {
    throw "No existe el clúster en '$dataDir'. Revisa la sección 'Puesta en marcha' del README."
}

& "$pgBin\pg_ctl.exe" status -D $dataDir *> $null
if ($LASTEXITCODE -eq 0) {
    Write-Host "PostgreSQL ya está en ejecución en 127.0.0.1:5433."
    exit 0
}

Write-Host "Iniciando PostgreSQL en 127.0.0.1:5433..."
& "$pgBin\pg_ctl.exe" start -D $dataDir -l $logFile -o "-p 5433 -h 127.0.0.1"
if ($LASTEXITCODE -ne 0) {
    throw "No se pudo iniciar PostgreSQL. Revisa el log: $logFile"
}

Write-Host "PostgreSQL listo. Base: denticare | Usuario: clinic"
