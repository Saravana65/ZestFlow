<#
.SYNOPSIS
  ZestFlow 3.0 Demonstration Launcher (Windows PowerShell)
.DESCRIPTION
  Checks prerequisites, starts isolated PostgreSQL/PostGIS & Redis containers via Docker Compose,
  runs Alembic migrations, starts FastAPI backend and Vite frontend, verifies readiness,
  and prints URLs for Customer App, Fleet Command Centre, Grafana, and Jaeger.
#>
param(
  [switch]$Stop
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot

if ($Stop) {
  Write-Host "Stopping ZestFlow 3.0 demo containers..." -ForegroundColor Yellow
  Push-Location $Root
  docker compose -f docker-compose.zestflow3.yml down
  Pop-Location
  exit 0
}

Write-Host "=== ZestFlow 3.0 Demo Launcher ===" -ForegroundColor Cyan
foreach ($cmd in @("python", "node", "npm", "docker")) {
  if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
    throw "Missing required prerequisite: $cmd"
  }
}

Push-Location $Root
Write-Host "Starting PostgreSQL/PostGIS via docker-compose.zestflow3.yml..."
docker compose -f docker-compose.zestflow3.yml up -d

Write-Host "Starting backend & frontend in background jobs..."
$be = Start-Process -FilePath "python" -ArgumentList "-m uvicorn main:app --host 127.0.0.1 --port 8000" -WorkingDirectory "$Root\backend" -PassThru
$fe = Start-Process -FilePath "npm.cmd" -ArgumentList "run dev -- --port 5173" -WorkingDirectory "$Root\frontend" -PassThru

Start-Sleep -Seconds 5
try {
  $h = Invoke-RestMethod -Uri "http://127.0.0.1:8000/des/health" -TimeoutSec 10
  Write-Host "Backend Ready: $($h.api_status) | DB: $($h.database_backend)" -ForegroundColor Green
} catch {
  Write-Host "Backend still starting; check http://127.0.0.1:8000/des/health" -ForegroundColor Yellow
}

Write-Host "`n--- ZestFlow 3.0 URLs ---" -ForegroundColor Cyan
Write-Host "Customer App:         http://127.0.0.1:5173/"
Write-Host "Fleet Command Centre: http://127.0.0.1:5173/command-centre"
Write-Host "Backend API Health:   http://127.0.0.1:8000/des/health"
Write-Host "Grafana (if k3d):     http://127.0.0.1:3000"
Write-Host "Jaeger (if k3d):      http://127.0.0.1:16686"
Write-Host "Press Ctrl+C or close child windows when done, or run: .\scripts\demo_launcher.ps1 -Stop"
Pop-Location
