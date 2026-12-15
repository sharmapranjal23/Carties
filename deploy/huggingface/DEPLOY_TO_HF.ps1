param(
    [string]$SpaceName = "apexbid-backend",
    [string]$ClientAppUrl = "https://apexbid-web.vercel.app,http://localhost:3000"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..")

if (-not (Get-Command hf -ErrorAction SilentlyContinue)) {
    throw "Hugging Face CLI ('hf') is not installed. Run: pip install huggingface_hub"
}

Write-Host "Checking Hugging Face login..." -ForegroundColor Cyan
$whoami = $null
try {
    $whoami = (hf auth whoami 2>$null | Select-Object -First 1).Trim()
} catch {}

if (-not $whoami -or $whoami -match "Not logged in") {
    Write-Host "Please login with a Hugging Face WRITE token from https://huggingface.co/settings/tokens" -ForegroundColor Yellow
    hf auth login
    $whoami = (hf auth whoami | Select-Object -First 1).Trim()
}

# Handle output format like 'user=username', 'user: username', or plain username
if ($whoami -match "[=:]\s*(.+)$") {
    $HfUser = $Matches[1].Trim()
} else {
    $HfUser = $whoami.Split()[0].Trim()
}

$SpaceId = "$HfUser/$SpaceName"
$SpaceUrl = "https://$($HfUser.ToLower())-$($SpaceName.ToLower()).hf.space"

Write-Host "Creating/verifying Hugging Face Docker Space: $SpaceId ..." -ForegroundColor Cyan
hf repos create $SpaceId --type space --sdk docker --flavor cpu-basic --exist-ok

$StageDir = Join-Path $env:TEMP ("apexbid-hf-stage-" + [Guid]::NewGuid().ToString("N").Substring(0, 8))
New-Item -ItemType Directory -Force -Path $StageDir | Out-Null

try {
    Copy-Item (Join-Path $RepoRoot "Dockerfile.huggingface") (Join-Path $StageDir "Dockerfile")
    Copy-Item (Join-Path $PSScriptRoot "SPACE_README.md") (Join-Path $StageDir "README.md")
    New-Item -ItemType Directory -Force -Path (Join-Path $StageDir "deploy\huggingface") | Out-Null
    Copy-Item (Join-Path $PSScriptRoot "nginx.conf") (Join-Path $StageDir "deploy\huggingface\nginx.conf")
    Copy-Item (Join-Path $PSScriptRoot "entrypoint.sh") (Join-Path $StageDir "deploy\huggingface\entrypoint.sh")

    # Copy only src/ without bin/obj/uploads/db artifacts
    $SrcDest = Join-Path $StageDir "src"
    robocopy (Join-Path $RepoRoot "src") $SrcDest /E /XD bin obj .vs uploads diagnostics /XF *.db *.db-wal *.db-shm *.log | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "Failed to stage src directory (robocopy exit $LASTEXITCODE)" }

    Write-Host "Uploading APEXBID backend bundle to Hugging Face Space ($SpaceId)..." -ForegroundColor Cyan
    hf upload $SpaceId $StageDir . --repo-type space

    Write-Host "`nUploaded successfully!" -ForegroundColor Green
    Write-Host "1. Monitor Docker build logs at: https://huggingface.co/spaces/$SpaceId" -ForegroundColor Yellow
    Write-Host "2. Once Space status turns 'Running', your permanent backend URL is:" -ForegroundColor Green
    Write-Host "   $SpaceUrl" -ForegroundColor White
    Write-Host "`n3. Then update Vercel (apexbid-web) env vars to $SpaceUrl and redeploy:" -ForegroundColor Cyan
    Write-Host "   BASE_API_URL=$SpaceUrl"
    Write-Host "   NEXT_PUBLIC_BASE_API=$SpaceUrl"
    Write-Host "   NEXT_PUBLIC_ID_URL=$SpaceUrl"
    Write-Host "   ID_URL_INTERNAL=$SpaceUrl"
} finally {
    Remove-Item $StageDir -Recurse -Force -ErrorAction SilentlyContinue
}
