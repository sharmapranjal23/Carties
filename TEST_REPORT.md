# TEST_REPORT.md — APEXBID Actual Verification & Test Results

**Verification Date:** 2026-12-14  
**Host Environment:** Windows 11 (`10.0.26300.0`), `.NET SDK 10.0.403`, `Node.js v26.13.1`, `7.35 GB` RAM.

## 1. Automated Build & Lint Results

| Check | Command | Result | Details |
|---|---|---|---|
| Backend Solution Build | `dotnet build Carsties.sln` | **PASS** | 0 errors across all 7 source + 3 test projects |
| Frontend ESLint | `npm run lint` | **PASS** | 0 errors (12 non-blocking `<img>`/unused warnings) |
| Frontend Production Build | `npm run build` | **PASS** | 0 TypeScript/Turbopack errors; all 13 App Router routes compiled |

## 2. Automated Unit & Concurrency Test Suites

| Suite | Scope | Passed | Failed | Skipped |
|---|---|---|---|---|
| `BidService.Tests` | Seller self-bid guard, Idempotency key replay, 12-thread Concurrent bidding consistency, Anti-sniping 120s extension, Automatic proxy counter-bidding | **5** | 0 | 0 |
| `AuctionService.Tests` (non-Docker filter) | `AuctionEntityTests` (`HasReservePrice`), `ValuationAndAiTests` (INR valuation bounds + offline AI assistant budget query) | **4** | 0 | 0 |
| `AuctionService.Tests` (Testcontainers) & `SearchService.Tests` (Testcontainers) | Postgres & Meilisearch container integration suites | **Not Executed** | — | Docker Desktop & WSL 2 are not installed on host |

## 3. Live Full-Stack E2E Verification (`31/31` Checks Passed)

Executed against live running processes (`IdentityService :5001`, `AuctionService :7001/:7777`, `SearchService :7002`, `BidService :7003`, `NotificationService :7004`, `GatewayService :6001`, `WebApp :3000`):

- **SSR Pages (`200 OK`):** `/`, `/explore`, `/listings/bmw-m4-comp`, `/listings/porsche-911-gt3`, `/auth/sign-in`
- **Auth Redirect Gates:** `/dashboard`, `/admin`, `/listings/create` redirect unauthenticated requests to `/auth/sign-in?callbackUrl=...`
- **IdentityServer OIDC:** Discovery `200`, Login & Register Razor Pages `200`, token issuance verified for `alice`, `bob`, `buyer1`, `admin`
- **SignalR Hub:** `POST /notifications/negotiate?negotiateVersion=1` via Gateway returned `200 OK` with `connectionToken`
- **Search Filters:** Verified brand (`Porsche` -> 3), fuel (`Electric` -> 4), city (`Mumbai` -> 9), budget (`maxPrice=3000000` -> 3), `endingSoon` (6), `upcoming` (4), `finished` (6)
- **Event Relay & Concurrency:** Created lot `201` -> synced to `SearchService` (`200`) -> 6 concurrent bids (`200 x 6`) -> synced `currentHighBid=18800000` back to `AuctionService`
- **AI Features:** Price estimator (`200`), Assistant comparison (`200`), Smart recommendations (`200`)
- **Payments & Notifications:** Deposit order + verification + GST invoice (`APEX-20261214-4A9432`), user notifications & email logs (`200`)
- **Admin RBAC & Export:** `buyer1` denied (`403`), `admin` allowed (`200`), 4 users listed, CSV export (`4,352` bytes)

## 4. Environment Blockers Observed

1. **Docker Desktop / WSL 2 Not Installed:** Containerized runtime (`docker compose up`) and Testcontainers suites could not be executed locally; mitigated with the verified `LocalDev` dual-mode profile.
2. **Chrome DevTools Remote Debugging Unavailable:** The `browser` subagent could not connect to Chrome (`DevToolsActivePort` not present on host), so visual mouse/click browser automation was blocked; SSR HTML, auth gates, SignalR negotiation, and API workflows were verified programmatically against the live running Next.js + .NET stack.
