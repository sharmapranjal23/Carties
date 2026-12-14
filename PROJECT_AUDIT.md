# PROJECT_AUDIT.md — Carsties to APEXBID Repository & Environment Audit

**Audit Date:** 2026-12-14  
**Source Repository:** Carsties (2026 Remastered Edition by TryCatchLearn)  
**Target Transformation:** **APEXBID** — *Intelligence Meets Automotive Excellence*  
**Workspace Path:** `c:\Users\sharm\Downloads\carsties-main\carsties-main`  
**Local Backup Path:** `c:\Users\sharm\Downloads\carsties-main\carsties-original-backup`

---

## 1. Environment & Toolchain Detection

| Component | Expected | Detected on Host | Status |
|---|---|---|---|
| OS | Windows 11 | Microsoft Windows NT 10.0.26300.0 | Verified |
| System RAM | ~8 GB laptop | 7.35 GB | Verified (requires lightweight local profile) |
| .NET SDK | .NET 10 | `10.0.403` | Verified |
| Node.js | Node.js 24+ | `v26.13.1` | Verified |
| npm | Latest | `11.6.2` | Verified |
| Git | Installed | `2.56.1.windows.1` | Verified |
| Python | Optional | Python 3.12 | Verified |
| SQL Server LocalDB | Optional | `SqlLocalDB.exe` (160) | Available |
| Docker Desktop | Required for Docker Compose | **Not installed / not in PATH** | **Blocker for Docker runtime** |
| WSL 2 | Required for Docker Desktop | **No WSL distros configured** | **Blocker for Docker runtime** |
| PostgreSQL / RabbitMQ / Meilisearch | Native or Docker | **Not installed locally** | **Mitigated via LocalDev profile** |
| `mkcert` | Optional for `.test` HTTPS | **Not installed** | **Mitigated via HTTP localhost / Kestrel dev certs** |

> **Architectural Decision for Local Execution:** Because Docker Desktop, WSL 2, PostgreSQL, RabbitMQ, and Meilisearch are not currently installed on this Windows 11 host, the platform will preserve **100% full Docker Compose support** (`PostgreSQL 18`, `RabbitMQ 4`, `Meilisearch`, `Redis`) while adding a **Zero-Docker `LocalDev` Mode** (SQLite + Wolverine In-Memory/HTTP Event Relay + Built-in Search Fallback) so every microservice and the Next.js frontend compile, start, persist data, and pass end-to-end verification natively on this 8 GB laptop.

---

## 2. Repository & Licensing Audit

- **Attribution:** `README.md` credits TryCatchLearn (`https://github.com/TryCatchLearn/carsties`) and the accompanying Udemy microservices course. No standalone `LICENSE` file exists in the root directory. Attribution will be preserved in `README.md` and documentation.
- **Version Control:** The extracted directory `carsties-main` contained no `.git` folder (commands walked up to `C:\Users\sharm`). A clean local backup was created at `carsties-original-backup` before any modifications. No remote repository will be modified or pushed to.

---

## 3. Solution & Microservice Inventory

| Project | Framework | Responsibility | Database / Store | Messaging / IPC |
|---|---|---|---|---|
| `src/Contracts` | `.NET 10.0` Class Library | Shared integration event contracts (`AuctionCreated`, `AuctionUpdated`, `AuctionDeleted`, `AuctionFinished`, `BidPlaced`) | None | Event schemas |
| `src/AuctionService` | `.NET 10.0` Web API | System of record for auctions and vehicle items; REST CRUD + gRPC server | PostgreSQL (`auctions`) via EF Core | WolverineFx + RabbitMQ fanout + EF Outbox |
| `src/BidService` | `.NET 10.0` Minimal API | Bid placement, bid history, scheduled auction-end checks | PostgreSQL (`bids`) via Dapper + DbUp | WolverineFx + RabbitMQ + gRPC client |
| `src/SearchService` | `.NET 10.0` Minimal API | Read-only search, filtering, sorting, pagination | Meilisearch (`items` index) | WolverineFx + RabbitMQ + HTTP catch-up sync |
| `src/IdentityService` | `.NET 10.0` Razor Pages | OIDC/OAuth2 provider (Duende IdentityServer 8.0.2 + ASP.NET Core Identity) | PostgreSQL (`identity`) via EF Core | None |
| `src/GatewayService` | `.NET 10.0` Web API | YARP reverse proxy, centralized JWT validation, SignalR CORS proxy | None | HTTP / WebSocket proxy |
| `src/NotificationService` | `.NET 10.0` Web API | Real-time SignalR hub (`/notifications`) broadcasting events to browser clients | None | WolverineFx + RabbitMQ consumer |
| `frontend/web-app` | Next.js `16.3.0` / React `19.2.8` | Customer-facing auction UI, OAuth client (`better-auth`), SignalR client | Cookie/stateless session | REST via Gateway + SignalR |
| `tests/AuctionService.Tests` | xUnit + Alba + Testcontainers | Integration & unit tests for AuctionService | Testcontainers PostgreSQL | Wolverine solo mode |
| `tests/SearchService.Tests` | xUnit + Alba + Testcontainers | Integration tests for SearchService | Testcontainers Meilisearch | Wolverine solo mode |

---

## 4. Baseline Build & Vulnerability Findings

### 4.1 .NET Solution Build
- `dotnet restore Carsties.sln`: Succeeded.
- `dotnet build Carsties.sln`: Succeeded with **0 errors** and **8 warnings**:
  - `NU1903` (High): `Microsoft.Bcl.Cryptography` `10.0.2` (transitive in `AuctionService`, `BidService`, `GatewayService`, `AuctionService.Tests`) — GHSA-jhxf-6qff-p2jg.
  - `NU1902` (Moderate): `Microsoft.AspNetCore.Identity.EntityFrameworkCore` `10.0.1` (`IdentityService`) — GHSA-47j5-f64q-w7xc.
  - `NU1902` / `NU1903` (Moderate/High): `System.Security.Cryptography.Pkcs` `9.0.0` (`IdentityService`) — GHSA-2fmv-rv2c-59x7, GHSA-846f-f764-76mx.
  - `CS8618`: Non-nullable `Host` property warning in `tests/SearchService.Tests/AppFixture.cs`.

---

## 5. Identified Bugs, Incomplete Features & Technical Debt

### 5.1 Critical Bugs in Original Codebase
1. **Reserve-Equal Bid Bug (`AuctionService/Handlers/AuctionFinishedHandler.cs`):**
   - `BidService` marks a bid equal to `ReservePrice` as `BidStatus.Accepted` (`amount >= auction.ReservePrice`).
   - However, `AuctionService.AuctionFinishedHandler` checks `auction.SoldAmount > auction.ReservePrice` (strictly greater than!), incorrectly marking an exact-reserve-met sale as `Status.ReserveNotMet`.
2. **Bid Concurrency Race Condition (`BidService/Endpoints/BidEndpoints.cs`):**
   - `PlaceBid` reads `GetHighestBidAsync` and inserts in separate non-transactional queries without row-level locking or optimistic concurrency, allowing concurrent requests to corrupt bid ordering and status.
3. **Create Listing Redirect Bug (`frontend/web-app/src/features/listings/AuctionForm.tsx`):**
   - On creation, `const id = auction?.id ?? null;` is used for `router.push(\`/listings/${id}\`)`, redirecting users to `/listings/null` instead of `result.data.id`.
4. **Live Bid History Deduplication Bug (`frontend/web-app/src/features/listings/details/BidHistory.tsx`):**
   - `bidsRef` is initialized once from `initialBids` and never updated on `setBids`, causing duplicate SignalR bids or stale ref comparisons.
5. **Badge Color Stale State (`frontend/web-app/src/features/listings/CurrentHighBidBadge.tsx`):**
   - Color classes evaluate the initial `amount` prop instead of `currentAmount` state, so live SignalR updates change the price text without updating reserve status color.
6. **Search Input Render-Phase Mutation (`frontend/web-app/src/components/nav/SearchInput.tsx`):**
   - Calls `setState` directly during render (`if (urlSearchTerm !== prevSearchTerm)`) and recreates `debounce(search, 500)` on every render.
7. **Sign-In Callback Bug (`frontend/web-app/src/app/auth/sign-in/page.tsx`):**
   - `String(searchParams["callbackUrl"]) || "/"` evaluates to the literal string `"undefined"` when `callbackUrl` is absent.
8. **Filter Label vs. Backend Mismatch (`SearchEndpoints.cs` vs `Filters.tsx`):**
   - Frontend UI labels filter as `"Ending < 10 hours"` while `SearchEndpoints.cs` filters `now.AddHours(6)`.
9. **Meilisearch Unquoted Filter Bug (`SearchEndpoints.cs`):**
   - `seller={seller}` and `winner={winner}` are not quoted in Meilisearch filter expressions.

### 5.2 Leftover / Debug / Security Issues
- **Dead Template Files:** `src/AuctionService/WeatherForecast.cs` and `src/AuctionService/Controllers/WeatherForecastController.cs` remain from project scaffolding.
- **Debug Exception Hook:** `AuctionsController.UpdateAuction` throws `Exception("bar")` when `Make == "foo"`.
- **Search Test Hooks:** `SearchService/Handlers/AuctionCreatedHandler.cs` throws `TransientSearchException` for `Make == "fail-once"` and `"fail-always"`.
- **Missing Roles & Claims:** `IdentityService` has no `Admin`/`Seller`/`Buyer` role seeding or role claims in `CustomProfileService`.
- **Hardcoded Secrets:** `NotASecret` in `Config.cs` / `auth.ts`, `BETTER_AUTH_SECRET` in `docker-compose.yml`, and committed signing key in `src/IdentityService/keys/`.
- **Missing Production Hardening:** No rate limiting, no security headers middleware, no Serilog structured logging across all services, no FluentValidation, no health check endpoints (`/health`), no Swagger/OpenAPI docs, no `Test` coverage for `BidService`.

### 5.3 Missing Domain & Product Features (Relative to APEXBID Requirements)
- No Indian automotive market localization (INR `₹` Lakh/Crore formatting, km, Indian cities, RTO registration format, IST timezone, 30+ Indian luxury/performance vehicles).
- No rich vehicle metadata (fuel type, transmission, engine capacity, horsepower, torque, top speed, 0-100 acceleration, ownership history, condition, inspection report, multi-image gallery, 360 viewer support).
- No advanced bidding engine (minimum increments, idempotency keys, anti-sniping extension, proxy/auto-bidding, outbid alerts).
- No Watchlist, User Dashboard, Multi-step Seller Wizard with file uploads, Admin Dashboard (moderation, audit logs, CSV/PDF reports), Payment/Deposit workflow (Razorpay test mode + local simulation), Email/In-App Notifications, or AI Features (Price Estimator, Automotive Assistant, Smart Recommendations, Bid Insights).
