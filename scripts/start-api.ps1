$ErrorActionPreference = "Stop"

$backend = Join-Path (Split-Path $PSScriptRoot -Parent) "backend"
$python = Join-Path $backend ".venv\Scripts\python.exe"

if (-not (Test-Path $python)) {
    throw "No existe el entorno virtual en '$backend\.venv'. Crea el venv e instala requirements.txt."
}

Set-Location $backend
Write-Host "API DentiCare en http://127.0.0.1:8000/api/"
& $python manage.py runserver 127.0.0.1:8000
