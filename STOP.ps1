param(
    [switch]$Docker
)

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

if ($Docker) {
    docker compose down
    exit $LASTEXITCODE
}

$PidFile = Join-Path $Root ".apexbid-pids.json"
if (Test-Path $PidFile) {
    $entries = Get-Content $PidFile -Raw | ConvertFrom-Json
    foreach ($entry in $entries) {
        try {
            $children = Get-CimInstance Win32_Process -Filter "ParentProcessId = $($entry.Pid)" -ErrorAction SilentlyContinue
            foreach ($child in $children) {
                Stop-Process -Id $child.ProcessId -Force -ErrorAction SilentlyContinue
            }
            Stop-Process -Id $entry.Pid -Force -ErrorAction SilentlyContinue
            Write-Host "Stopped $($entry.Name) (PID $($entry.Pid))" -ForegroundColor Yellow
        } catch {}
    }
    Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
}

# Ensure no orphaned dotnet/node processes remain bound to APEXBID ports
$ports = @(5001, 6001, 7001, 7002, 7003, 7004, 7777, 3000)
foreach ($p in $ports) {
    $conns = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue
    foreach ($c in $conns) {
        if ($c.OwningProcess -gt 0) {
            Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue
        }
    }
}

Write-Host "APEXBID local services stopped." -ForegroundColor Green
