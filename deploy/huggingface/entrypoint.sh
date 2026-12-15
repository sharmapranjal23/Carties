#!/usr/bin/env bash
set -euo pipefail

mkdir -p /app/local-data /app/publish/AuctionService/wwwroot/uploads /tmp/nginx_client /tmp/nginx_proxy /tmp/nginx_fastcgi /tmp/nginx_uwsgi /tmp/nginx_scgi

if [ -z "${PUBLIC_BASE_URL:-}" ]; then
  if [ -n "${SPACE_HOST:-}" ]; then
    PUBLIC_BASE_URL="https://${SPACE_HOST}"
  else
    PUBLIC_BASE_URL="http://localhost:7860"
  fi
fi

export ASPNETCORE_ENVIRONMENT="LocalDev"
export DOTNET_ENVIRONMENT="LocalDev"
export ClientAppUrl="${CLIENT_APP_URL:-https://apexbid-web.vercel.app,http://localhost:3000}"
export ClientApp="${CLIENT_APP_URL:-https://apexbid-web.vercel.app,http://localhost:3000}"
export IdentityServer__IssuerUri="${IDENTITY_ISSUER_URI:-$PUBLIC_BASE_URL}"

if [ -n "${OIDC_CLIENT_SECRET:-}" ]; then
  export IdentityServer__ClientSecret="${OIDC_CLIENT_SECRET}"
fi

echo "[APEXBID] Starting services with Public URL: ${PUBLIC_BASE_URL}"
echo "[APEXBID] Allowed ClientApp CORS/Redirect: ${ClientAppUrl}"

PIDS=()

cleanup() {
  echo "[APEXBID] Shutting down..."
  for pid in "${PIDS[@]:-}"; do
    kill "$pid" 2>/dev/null || true
  done
  wait || true
}
trap cleanup SIGTERM SIGINT

wait_health() {
  local name="$1"
  local url="$2"
  for i in $(seq 1 45); do
    if curl -fsS "$url" >/dev/null 2>&1; then
      echo "[APEXBID] ${name} healthy (${url})"
      return 0
    fi
    sleep 1
  done
  echo "[APEXBID] ERROR: ${name} failed healthcheck at ${url}" >&2
  return 1
}

(cd /app/publish/IdentityService && exec dotnet IdentityService.dll --urls "http://localhost:5001") &
PIDS+=($!)
wait_health "IdentityService" "http://127.0.0.1:5001/health"

(cd /app/publish/AuctionService && exec dotnet AuctionService.dll) &
PIDS+=($!)
wait_health "AuctionService" "http://127.0.0.1:7001/health"

(cd /app/publish/SearchService && exec dotnet SearchService.dll --urls "http://localhost:7002") &
PIDS+=($!)

(cd /app/publish/BidService && exec dotnet BidService.dll --urls "http://localhost:7003") &
PIDS+=($!)

(cd /app/publish/NotificationService && exec dotnet NotificationService.dll --urls "http://localhost:7004") &
PIDS+=($!)

(cd /app/publish/GatewayService && exec dotnet GatewayService.dll --urls "http://localhost:6001") &
PIDS+=($!)

wait_health "SearchService" "http://127.0.0.1:7002/health"
wait_health "BidService" "http://127.0.0.1:7003/health"
wait_health "NotificationService" "http://127.0.0.1:7004/health"
wait_health "GatewayService" "http://127.0.0.1:6001/health"

echo "[APEXBID] All 6 .NET microservices ready. Starting Nginx on port 7860..."
exec nginx -c /etc/nginx/nginx.conf -g "daemon off;"
