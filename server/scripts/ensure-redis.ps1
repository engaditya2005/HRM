
$ErrorActionPreference = "Stop"

if ($env:SKIP_REDIS_ENSURE -eq "1") {
  Write-Host 'redis: SKIP_REDIS_ENSURE=1 - skipping Docker/Redis check.'
  exit 0
}

$ServerRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ServerRoot

function Test-DockerEngine {
  docker info 2>$null | Out-Null
  return ($LASTEXITCODE -eq 0)
}

if (-not (Test-DockerEngine)) {
  Write-Host 'redis: Docker engine not reachable.'

  $dockerDesktop = $env:DOCKER_DESKTOP_PATH
  if (-not $dockerDesktop) {
    $dockerDesktop = "C:\Program Files\Docker\Docker\Docker Desktop.exe"
  }

  if (-not (Test-Path -LiteralPath $dockerDesktop)) {
    Write-Host 'redis: Docker Desktop not found. Install from:'
    Write-Host ' https://docs.docker.com/desktop/setup/install/windows-install/'
    Write-Host " Expected path: $dockerDesktop"
    Write-Host '  Or set DOCKER_DESKTOP_PATH to Docker Desktop.exe'
    exit 1
  }

  Write-Host 'redis: Starting Docker Desktop...'
  Start-Process -FilePath $dockerDesktop
  $deadline = (Get-Date).AddSeconds(180)
  $ready = $false
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Seconds 3
    if (Test-DockerEngine) {
      $ready = $true
      break
    }
    Write-Host 'redis: Waiting for Docker engine...'
  }

  if (-not $ready) {
    Write-Host 'redis: Docker did not become ready within 180s. Start Docker Desktop manually and retry.'
    exit 1
  }
}

Write-Host 'redis: Docker OK. Starting redis (image pulls automatically if missing)...'
docker compose up -d redis
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

$pong = docker exec hrm2-redis redis-cli ping 2>$null
if ($pong -match "PONG") {
  Write-Host 'redis: hrm2-redis is up (PONG).'
} else {
  Write-Host 'redis: Container started but ping failed. Try: docker logs hrm2-redis'
}

exit 0
