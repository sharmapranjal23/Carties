param(
    [switch]$BackendOnly,
    [switch]$Docker
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

if ($Docker) {
    Write-Host "Starting APEXBID via Docker Compose..." -ForegroundColor Green
    docker compose up -d --build
    exit $LASTEXITCODE
}

$LogsDir = Join-Path $Root "logs"
New-Item -ItemType Directory -Force -Path $LogsDir | Out-Null

# Stop any prior local instances
$PidFile = Join-Path $Root ".apexbid-pids.json"
if (Test-Path $PidFile) {
    try {
        $oldPids = Get-Content $PidFile -Raw | ConvertFrom-Json
        foreach ($entry in $oldPids) {
            Stop-Process -Id $entry.Pid -Force -ErrorAction SilentlyContinue
        }
    } catch {}
    Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
}

$services = @(
    @{ Name = "IdentityService"; Path = "src/IdentityService"; Url = "http://localhost:5001" },
    @{ Name = "AuctionService"; Path = "src/AuctionService"; Url = "http://localhost:7001" },
    @{ Name = "BidService"; Path = "src/BidService"; Url = "http://localhost:7003" },
    @{ Name = "SearchService"; Path = "src/SearchService"; Url = "http://localhost:7002" },
    @{ Name = "NotificationService"; Path = "src/NotificationService"; Url = "http://localhost:7004" },
    @{ Name = "GatewayService"; Path = "src/GatewayService"; Url = "http://localhost:6001" }
)

Write-Host "Building APEXBID .NET solution..." -ForegroundColor Cyan
dotnet build Carsties.sln --no-restore --disable-build-servers -v quiet
if ($LASTEXITCODE -ne 0) { throw "Backend build failed." }

$started = @()
foreach ($svc in $services) {
    $svcDir = Join-Path $Root $svc.Path
    $outLog = Join-Path $LogsDir "$($svc.Name).out.log"
    $errLog = Join-Path $LogsDir "$($svc.Name).err.log"

    $envCmd = "`$env:ASPNETCORE_ENVIRONMENT='LocalDev'; `$env:DOTNET_ENVIRONMENT='LocalDev'; dotnet run --no-build --no-launch-profile --urls $($svc.Url)"
    if ($svc.Name -eq "AuctionService") {
        # AuctionService uses Kestrel endpoints from appsettings.LocalDev.json (7001 HTTP + 7777 gRPC)
        $envCmd = "`$env:ASPNETCORE_ENVIRONMENT='LocalDev'; `$env:DOTNET_ENVIRONMENT='LocalDev'; dotnet run --no-build --no-launch-profile"
    }

    $proc = Start-Process -FilePath "powershell.exe" `
        -ArgumentList "-NoProfile", "-Command", $envCmd `
        -WorkingDirectory $svcDir `
        -RedirectStandardOutput $outLog `
        -RedirectStandardError $errLog `
        -WindowStyle Hidden `
        -PassThru

    $started += [PSCustomObject]@{ Name = $svc.Name; Pid = $proc.Id; Url = $svc.Url }
    Write-Host "Started $($svc.Name) (PID $($proc.Id)) -> $($svc.Url)" -ForegroundColor Green
}

if (-not $BackendOnly) {
    $feDir = Join-Path $Root "frontend/web-app"
    $feOut = Join-Path $LogsDir "WebApp.out.log"
    $feErr = Join-Path $LogsDir "WebApp.err.log"
    $feScript = if (Test-Path (Join-Path $feDir ".next/BUILD_ID")) { "npm run start -- --port 3000" } else { "npm run dev -- --port 3000" }
    $feProc = Start-Process -FilePath "powershell.exe" `
        -ArgumentList "-NoProfile", "-Command", $feScript `
        -WorkingDirectory $feDir `
        -RedirectStandardOutput $feOut `
        -RedirectStandardError $feErr `
        -WindowStyle Hidden `
        -PassThru
    $started += [PSCustomObject]@{ Name = "WebApp"; Pid = $feProc.Id; Url = "http://localhost:3000" }
    Write-Host "Started WebApp (PID $($feProc.Id)) -> http://localhost:3000 ($feScript)" -ForegroundColor Green
}

$started | ConvertTo-Json | Set-Content $PidFile -Encoding UTF8

Write-Host "`nWaiting for service health checks..." -ForegroundColor Cyan
$deadline = (Get-Date).AddSeconds(45)
foreach ($svc in $services) {
    $healthy = $false
    while ((Get-Date) -lt $deadline) {
        try {
            $resp = Invoke-WebRequest -Uri "$($svc.Url)/health" -UseBasicParsing -TimeoutSec 2
            if ($resp.StatusCode -eq 200) { $healthy = $true; break }
        } catch {}
        Start-Sleep -Milliseconds 600
    }
    if ($healthy) {
        Write-Host "  [OK] $($svc.Name) healthy at $($svc.Url)/health" -ForegroundColor Green
    } else {
        Write-Host "  [WARN] $($svc.Name) did not report healthy within timeout (check logs/$($svc.Name).err.log)" -ForegroundColor Yellow
    }
}

Write-Host "`nAPEXBID is ready:" -ForegroundColor Cyan
Write-Host "  Frontend:      http://localhost:3000"
Write-Host "  API Gateway:   http://localhost:6001"
Write-Host "  Identity:      http://localhost:5001"
Write-Host "  Auctions API:  http://localhost:7001/swagger"
Write-Host "Stop anytime with: .\STOP.ps1"
