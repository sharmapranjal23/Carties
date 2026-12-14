# TASKS.md — APEXBID Transformation Checklist

## Phase 1 — Complete Repository Audit
- [x] Inspect repository structure, projects, specs, Dockerfiles, and configs
- [x] Detect actual host environment versions (.NET 10.0.403, Node 26.13.1, Git 2.56.1, no Docker/WSL2)
- [x] Create local backup (`carsties-original-backup`)
- [x] Document findings in `PROJECT_AUDIT.md`

## Phase 2 — Run Original Application (Baseline)
- [x] Restore .NET dependencies (`dotnet restore`)
- [x] Build original .NET solution (`dotnet build`)
- [ ] Install frontend npm dependencies (`npm ci`) & verify baseline build
- [ ] Establish runnable local baseline (Dual-mode LocalDev support for non-Docker Windows host + Docker Compose verification)
- [ ] Verify baseline auth, auction CRUD, search, and bidding endpoints

## Phase 3–5 — Backend Domain Expansion, Indian Market & Bidding Engine (Phases 6, 11, 13, 14)
- [ ] Upgrade vulnerable NuGet packages (`Microsoft.Bcl.Cryptography`, Identity EF Core, `System.Security.Cryptography.Pkcs`)
- [ ] Add Dual-Mode Database & Messaging (`LocalDev` SQLite + In-Process/HTTP Event Relay alongside PostgreSQL + RabbitMQ)
- [ ] Expand `AuctionService` & `Contracts` with Indian automotive specs, multi-images, inspection reports, status approval, watchlist, notifications, payments/deposits, audit logs
- [ ] Seed 32+ realistic Indian market luxury & performance vehicles (INR, km, Indian cities, RTO registration, demo marker)
- [ ] Enhance `BidService` with transactional concurrency safety, min bid increments, idempotency, anti-sniping extensions, proxy/auto-bidding, and outbid events
- [ ] Enhance `SearchService` with multi-criteria automotive filtering (brand, model, price, year, fuel, transmission, location, mileage)
- [ ] Enhance `IdentityService` with `Admin`, `Seller`, `Buyer` roles, demo accounts, and role claims
- [ ] Enhance `NotificationService` with persistent in-app notifications, outbid alerts, and simulated email logs
- [ ] Enhance `GatewayService` with new routes, rate limiting, security headers, health checks, and OpenAPI/Swagger
- [ ] Add Serilog structured logging, FluentValidation, Global Exception Handling, and Health Checks across services

## Phase 7 — AI-Powered Features
- [ ] Implement AI Vehicle Price Estimator (statistical/ML valuation model with supporting factors, zero fabricated confidence)
- [ ] Implement AI Automotive Assistant (Gemini API via env var + intelligent local catalog/comparison fallback)
- [ ] Implement Smart Recommendations (browsing/watchlist/budget/bidding-driven)
- [ ] Implement Intelligent Bid Insights (comparable sales & historical bid trend analysis)

## Phase 12 — Payment & Notification System
- [ ] Implement Razorpay Test-Mode & Local Sandbox Simulation for auction security deposits & winner settlement
- [ ] Implement payment history, status tracking, and downloadable invoice generation
- [ ] Implement persistent notification center & simulated email dispatch logs

## Phase 3–10 — Complete APEXBID Luxury Frontend Redesign
- [ ] Establish APEXBID design system (Obsidian `#09090B`, Graphite `#121316`, Metallic Silver `#E4E4E7`, Electric Lime `#C6FF00`, Tailwind v4 + Framer Motion + Lucide + Recharts)
- [ ] Implement INR Lakh/Crore currency & IST formatting utilities
- [ ] Build Premium Navigation Bar (ApexBid branding, Explore Cars, Live Auctions, Upcoming, Sell Your Car, Watchlist, Notifications, User Profile, AI Assistant trigger)
- [ ] Build Cinematic Homepage (Full-width Hero with live countdown/bid, Advanced Vehicle Search, Live Auctions, Ending Soon, Featured Luxury, Browse by Brand, Recently Sold, How It Works, Minimal Footer)
- [ ] Build Advanced Vehicle Details Page (Full-screen gallery, zoom, 360° viewer support, specs, ownership, inspection report, live SignalR bidding panel, interactive price chart, proxy bid, watchlist, similar cars, AI insights)
- [ ] Build User Dashboard (Profile, Active/Winning/Lost bids, Watchlist, My Listings, History, Notifications, Spending analytics, Bid charts, Recently viewed, Settings)
- [ ] Build 8-Step Seller Portal Wizard (Basic Info, Specs, Condition, Photo Uploads, Document Uploads, Reserve Price, Duration, Preview & Submit + Draft saving + Seller analytics)
- [ ] Build Role-Protected Admin Dashboard (KPIs, User/Seller management, Listing approval, Moderation, Reported listings, Suspicious bidding review, Audit logs, Charts, CSV export, PDF report)

## Phase 15 — Docker & DevOps
- [ ] Update Dockerfiles, `docker-compose.yml`, and add `docker-compose.lightweight.yml` for 8GB RAM laptops
- [ ] Add `.env.example`, `START.ps1`, `STOP.ps1`, and updated `.github/workflows` CI checks

## Phase 16 — Complete Testing & Browser E2E Verification
- [ ] Add unit, integration, and concurrent bidding tests (without requiring Docker to pass)
- [ ] Run backend tests (`dotnet test`)
- [ ] Run frontend production build (`npm run build`) and lint (`npm run lint`)
- [ ] Start all services & frontend locally and run API + real-time SignalR + concurrency verification
- [ ] Verify full UI & workflows in live headless/DevTools browser via browser subagent

## Phase 17 — Final Delivery Documentation
- [ ] Generate/update `README.md`, `ARCHITECTURE.md`, `API_DOCUMENTATION.md`, `DATABASE_DESIGN.md`, `SETUP_GUIDE.md`, `TEST_REPORT.md`, `PROJECT_EXPLANATION.md`, `INTERVIEW_QUESTIONS.md`, `IMPLEMENTATION_STATUS.md`
