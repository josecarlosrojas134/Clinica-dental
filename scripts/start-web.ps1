$ErrorActionPreference = "Stop"

$frontend = Join-Path (Split-Path $PSScriptRoot -Parent) "frontend"

if (-not (Test-Path (Join-Path $frontend "node_modules"))) {
    throw "No existe '$frontend\node_modules'. Ejecuta 'npm install' dentro de frontend."
}

Set-Location $frontend
Write-Host "Frontend DentiCare en http://localhost:4200/"
npm start
