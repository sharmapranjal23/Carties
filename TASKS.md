# TASKS.md — APEXBID Transformation Checklist

## Phase 1 — Complete Repository Audit
- [x] Inspect repository structure, projects, specs, Dockerfiles, and configs
- [x] Detect actual host environment versions (.NET 10.0.403, Node 26.13.1, Git 2.56.1, 7.35 GB RAM, no Docker/WSL2)
- [x] Create local backup (`carsties-original-backup`) and initialize local git repo
- [x] Document findings in `PROJECT_AUDIT.md`

## Phase 2 — Run Original Application (Baseline)
- [x] Restore .NET dependencies (`dotnet restore`)
- [x] Build original .NET solution (`dotnet build`)
- [x] Install frontend npm dependencies (`npm ci`) & verify baseline build
- [x] Establish runnable local baseline (Dual-Mode `LocalDev` SQLite + HTTP Event Relay + Docker Compose)
- [x] Verify baseline auth, auction CRUD, search, and bidding endpoints

## Phase 3–14 — Backend & Frontend Transformation
- [x] Dual-Mode Database & Messaging (`Sqlite`/`HttpRelay` + `Postgres`/`RabbitMQ`)
- [x] Expand `AuctionService` & `Contracts` with Indian automotive specs, multi-images, inspection reports, watchlist, payments, audit logs
- [x] Seed 32 realistic Indian market luxury & performance vehicles (verified Wikimedia Commons imagery, INR, km, Indian cities, RTO formats, demo tags)
- [x] Enhance `BidService` with atomic concurrency, min increments, idempotency, anti-sniping 120s extensions, proxy bidding, and outbid alerts
- [x] Enhance `SearchService` with multi-criteria automotive filtering (brand, model, price, year, fuel, transmission, city, mileage)
- [x] Enhance `IdentityService` with `Admin`, `Seller`, `Buyer` roles, demo accounts, role claims, and APEXBID dark login/register UI
- [x] Enhance `NotificationService` with SignalR events, persistent in-app alerts, and simulated email dispatch logs
- [x] Enhance `GatewayService` with all routes, rate limiting, security headers, health checks, and Serilog
- [x] Implement AI Vehicle Price Estimator, AI Automotive Concierge (Gemini + DB fallback), Smart Recommendations, and Bid Insights
- [x] Implement Razorpay test-mode / local simulation deposits, settlements, and GST invoices
- [x] Complete APEXBID Obsidian & Electric Lime Frontend (10-section Homepage, `/explore`, Vehicle Details + 360° + Bid Chart, User Dashboard, 8-step Seller Wizard, Role-Protected Admin Control Room)

## Phase 15 — Docker & DevOps
- [x] Update `docker-compose.yml` and add `docker-compose.lightweight.yml` for 8GB RAM laptops
- [x] Add `.env.example`, `START.ps1`, `STOP.ps1`, and `.github/workflows/ci.yml`

## Phase 16 — Complete Testing & Verification
- [x] `BidService.Tests` (5/5 passing without Docker) & `AuctionService.Tests` non-Docker unit tests (4/4 passing)
- [x] Frontend `npm run lint` (0 errors) & `npm run build` (0 errors)
- [x] Live full-stack E2E verification (`31/31` SSR, OIDC, SignalR, Search, Concurrency, AI, Payments, Admin RBAC checks passed)
- [ ] Docker Testcontainers suites (`AuctionService.Tests` & `SearchService.Tests` container fixtures — blocked by missing Docker Desktop/WSL2 on host)
- [ ] Interactive Chrome DevTools browser clicks (blocked by Chrome remote debugging `DevToolsActivePort` not enabled on host)

## Phase 17 — Final Delivery Documentation
- [x] Generate `README.md`, `PROJECT_AUDIT.md`, `ARCHITECTURE.md`, `API_DOCUMENTATION.md`, `DATABASE_DESIGN.md`, `SETUP_GUIDE.md`, `TEST_REPORT.md`, `PROJECT_EXPLANATION.md`, `INTERVIEW_QUESTIONS.md`, `IMPLEMENTATION_STATUS.md`
