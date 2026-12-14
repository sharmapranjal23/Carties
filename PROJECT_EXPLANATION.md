# PROJECT_EXPLANATION.md — Engineering Deep Dive

## What Changed from Carsties to APEXBID

Carsties began as a minimal 6-service educational auction repo with 10 USD-denominated cars, basic scaffolding, and Docker-only dependencies. APEXBID elevates it into an enterprise-grade, India-localized luxury automotive marketplace while preserving every core microservice boundary and business rule.

## Key Engineering Highlights

1. **Concurrency-Safe Bidding Engine (`BidRepository.PlaceBidAtomicAsync`):**
   - Original `PlaceBid` performed check-then-insert without locking.
   - APEXBID wraps every manual and proxy bid in a per-auction `SemaphoreSlim` + `Serializable` database transaction, enforcing `Idempotency-Key` deduplication, dynamic INR bid increments, seller self-bid blocking, anti-sniping 120s extensions, and competing proxy counter-bidding atomically.
2. **Dual-Mode Infrastructure (`LocalDev` vs `Docker/Postgres`):**
   - Because many developer laptops (and this 8 GB RAM host) lack Docker Desktop or heavy local brokers, every service cleanly switches between `PostgreSQL + RabbitMQ + Meilisearch` and `SQLite WAL + HTTP Event Relay + SqliteSearchIndexStore` via configuration without duplicating business handlers.
3. **Transparent AI Intelligence (`ValuationAndAiService`):**
   - Price estimation uses comparable DB vehicles and transparent depreciation curves (never fabricated confidence percentages).
   - The Automotive Concierge calls Gemini when `GEMINI_API_KEY` is provided, and gracefully runs a live SQL/LINQ automotive query engine over real inventory when offline/unkeyed.
4. **Luxury Automotive UI (`Next.js 16 + React 19 + Tailwind v4`):**
   - Obsidian `#09090B` & Electric Lime `#C6FF00` architectural UI with self-hosted `@fontsource` typography, Recharts bid/analytics visualizations, multi-angle/360° vehicle inspection, 8-step Seller Wizard with file uploads, Collector Dashboard, and Role-Protected Admin Control Room.
