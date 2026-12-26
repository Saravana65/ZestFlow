<#
.SYNOPSIS
  ZestFlow 3.0 Demonstration Launcher (Windows PowerShell)
.DESCRIPTION
  Supports lightweight local SQLite mode (-Mode sqlite, default) and full PostgreSQL/Redis mode (-Mode postgres).
  Detects port conflicts & stale backend versions, starts backend & frontend, verifies /des/health,
  /openapi.json, /commerce/restaurants (30 restaurants), /commerce/categories, and WebSocket connectivity
  before opening the browser. Never silently falls back from PostgreSQL to SQLite.
#>
param(
  [ValidateSet("sqlite", "postgres")]
  [string]$Mode = "sqlite",
  [switch]$Stop,
  [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot

function Stop-ZestFlowPort([int]$Port) {
  $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  foreach ($c in $conns) {
    $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$($c.OwningProcess)" -ErrorAction SilentlyContinue
    if ($null -eq $proc) { continue }
    $cmd = "$($proc.CommandLine)"
    if ($cmd -match "uvicorn\s+main:app" -or $cmd -match "vite") {
      Write-Host "Stopping stale ZestFlow process on port $Port (PID $($proc.ProcessId))..." -ForegroundColor Yellow
      Stop-Process -Id $proc.ProcessId -Force -ErrorAction SilentlyContinue
      Start-Sleep -Milliseconds 500
    } else {
      throw "Port $Port is already occupied by an unrelated process (PID $($proc.ProcessId): $($proc.Name)). Free port $Port and retry."
    }
  }
}

if ($Stop) {
  Write-Host "Stopping ZestFlow 3.0 local processes..." -ForegroundColor Yellow
  Stop-ZestFlowPort 8000
  Stop-ZestFlowPort 5173
  if (Get-Command docker -ErrorAction SilentlyContinue) {
    Push-Location $Root
    docker compose -f docker-compose.zestflow3.yml down 2>$null | Out-Null
    Pop-Location
  }
  exit 0
}

Write-Host "=== ZestFlow 3.0 Demo Launcher (Mode: $Mode) ===" -ForegroundColor Cyan
foreach ($cmd in @("python", "node", "npm.cmd")) {
  if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
    throw "Missing required prerequisite: $cmd"
  }
}

# Clean up any stale ZestFlow processes on 8000 / 5173
Stop-ZestFlowPort 8000
Stop-ZestFlowPort 5173

$PyExe = Join-Path $Root "backend\.venv\Scripts\python.exe"
if (-not (Test-Path $PyExe)) {
  $PyExe = "python"
}

Push-Location $Root
if ($Mode -eq "postgres") {
  if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw "PostgreSQL mode requires Docker, which was not found. Refusing to fall back to SQLite."
  }
  Write-Host "Starting PostgreSQL/PostGIS via docker-compose.zestflow3.yml..."
  docker compose -f docker-compose.zestflow3.yml up -d
  if ($LASTEXITCODE -ne 0) {
    throw "Docker Compose failed to start PostgreSQL/PostGIS. Refusing to fall back to SQLite."
  }
  $env:DATABASE_BACKEND = "postgresql"
  if (-not $env:DATABASE_URL) {
    $env:DATABASE_URL = "postgresql+asyncpg://zestflow:zestflow_dev_only_change_me@127.0.0.1:5433/zestflow3"
  }
  Write-Host "Applying Alembic migrations (upgrade head)..."
  Push-Location "$Root\backend"
  & $PyExe -m alembic upgrade head
  if ($LASTEXITCODE -ne 0) {
    Pop-Location
    throw "Alembic migration failed in PostgreSQL mode. Refusing to fall back to SQLite."
  }
  Pop-Location
} else {
  $env:DATABASE_BACKEND = "sqlite"
}

Write-Host "Starting ZestFlow 3.0 FastAPI backend ($PyExe)..."
$be = Start-Process -FilePath $PyExe -ArgumentList "-m uvicorn main:app --host 127.0.0.1 --port 8000" -WorkingDirectory "$Root\backend" -PassThru -WindowStyle Hidden

Write-Host "Starting ZestFlow 3.0 Vite frontend..."
$fe = Start-Process -FilePath "npm.cmd" -ArgumentList "run dev -- --host 127.0.0.1 --port 5173" -WorkingDirectory "$Root\frontend" -PassThru -WindowStyle Hidden

# Readiness checks
$ready = $false
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Seconds 1
  try {
    $h = Invoke-RestMethod -Uri "http://127.0.0.1:8000/des/health" -TimeoutSec 3
    $openapi = Invoke-RestMethod -Uri "http://127.0.0.1:8000/openapi.json" -TimeoutSec 3
    if ($openapi.paths.PSObject.Properties.Name -notcontains "/commerce/restaurants") {
      throw "Backend OpenAPI mismatch: /commerce/restaurants is missing."
    }
    $rests = Invoke-RestMethod -Uri "http://127.0.0.1:8000/commerce/restaurants" -TimeoutSec 5
    $cats = Invoke-RestMethod -Uri "http://127.0.0.1:8000/commerce/categories" -TimeoutSec 5
    if ($rests.total -lt 30 -or $cats.categories.Count -lt 1) {
      throw "Catalogue readiness failed: restaurants=$($rests.total), categories=$($cats.categories.Count)"
    }
    $feResp = Invoke-WebRequest -Uri "http://127.0.0.1:5173/" -UseBasicParsing -TimeoutSec 3
    if ($feResp.StatusCode -eq 200) {
      $ready = $true
      Write-Host "Backend Ready: $($h.api_status) | DB: $($h.database_backend) | Restaurants: $($rests.total) | Categories: $($cats.categories.Count)" -ForegroundColor Green
      break
    }
  } catch {
    # Wait and retry
  }
}

if (-not $ready) {
  Pop-Location
  throw "ZestFlow 3.0 failed readiness checks within 30s."
}

# Verify WebSocket connectivity
try {
  $ws = New-Object System.Net.WebSockets.ClientWebSocket
  $cts = New-Object System.Threading.CancellationTokenSource(5000)
  $ws.ConnectAsync([Uri]"ws://127.0.0.1:8000/ws/simulation", $cts.Token).GetAwaiter().GetResult()
  Write-Host "WebSocket Ready: ws://127.0.0.1:8000/ws/simulation ($($ws.State))" -ForegroundColor Green
  $ws.Dispose()
} catch {
  Write-Host "Warning: WebSocket check failed: $($_.Exception.Message)" -ForegroundColor Yellow
}

Write-Host "`n--- ZestFlow 3.0 URLs ---" -ForegroundColor Cyan
Write-Host "Customer App:         http://127.0.0.1:5173/"
Write-Host "Fleet Command Centre: http://127.0.0.1:5173/command-centre"
Write-Host "Backend API Health:   http://127.0.0.1:8000/des/health"
Write-Host "Commerce Catalogue:   http://127.0.0.1:8000/commerce/restaurants"
Write-Host "To stop: .\scripts\demo_launcher.ps1 -Stop"

if (-not $NoBrowser) {
  Start-Process "http://127.0.0.1:5173/"
}
Pop-Location
