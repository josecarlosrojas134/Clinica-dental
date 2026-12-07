$ErrorActionPreference = "Stop"

$backend = Join-Path (Split-Path $PSScriptRoot -Parent) "backend"
$python = Join-Path $backend ".venv\Scripts\python.exe"

if (-not (Test-Path $python)) {
    throw "No existe el entorno virtual en '$backend\.venv'."
}

Set-Location $backend
& $python manage.py seed_demo
