# APEXBID — Intelligence Meets Automotive Excellence

> **Attribution:** APEXBID is built upon the open-source [Carsties](https://github.com/TryCatchLearn/carsties) `.NET` & `Next.js` microservices auction architecture by TryCatchLearn (Udemy course repository). All original attribution is preserved alongside our full-stack luxury automotive marketplace transformation.

---

## Quick Start (Zero-Docker Windows LocalDev — Optimized for 8 GB RAM)

```powershell
# 1. Start all 6 .NET microservices + Next.js frontend
.\START.ps1

# 2. Stop all services cleanly
.\STOP.ps1
```

## Service URLs

| Service / Portal | URL |
|---|---|
| **APEXBID Web Marketplace** | `http://localhost:3000` |
| **Inventory Explorer** | `http://localhost:3000/explore` |
| **Collector Dashboard** | `http://localhost:3000/dashboard` |
| **Seller Consignment Wizard** | `http://localhost:3000/listings/create` |
| **Admin Control Room** | `http://localhost:3000/admin` |
| **API Gateway (YARP)** | `http://localhost:6001` |
| **AuctionService Swagger / OpenAPI** | `http://localhost:7001/swagger` |
| **IdentityService (OIDC)** | `http://localhost:5001` |

## Demo Accounts

| Role | Username | Password |
|---|---|---|
| **Admin** (`Vikram Malhotra`, Mumbai) | `admin` | `Admin@123!` |
| **Seller / Buyer** (`Ananya Sharma`, Bengaluru) | `alice` | `Pass123$` |
| **Seller / Buyer** (`Rohan Kapoor`, New Delhi) | `bob` | `Pass123$` |
| **Buyer** (`Arjun Mehta`, Pune) | `buyer1` | `Pass123$` |

## Key Capabilities

- **6-Microservice .NET 10 Architecture:** `IdentityService`, `AuctionService` (REST + gRPC), `BidService` (Dapper + atomic concurrency), `SearchService` (Meilisearch + SQLite fallback), `NotificationService` (SignalR + persistent alerts/emails), and `GatewayService` (YARP + rate limiting + security headers).
- **Dual-Mode Infrastructure:** Runs via Docker Compose (`PostgreSQL 18`, `RabbitMQ 4`, `Meilisearch`, `Redis`) **or** natively on an 8 GB RAM laptop via `LocalDev` (`SQLite` + HTTP Event Relay).
- **Indian Automotive Localization:** INR (`₹`) Lakh/Crore formatting, kilometers, Indian cities, RTO registration format, IST timestamps, and 32 seeded demonstration vehicles.
- **Advanced Bidding Engine:** Transactional per-auction locking, idempotency keys, dynamic minimum increments, anti-sniping 120s extensions, automatic proxy bidding, and suspicious bid flagging.
- **AI & Payments:** Rule-based/comparable Price Estimator, Gemini/Local Inventory Automotive Concierge, Smart Recommendations, Bid Insights, and Razorpay Test-Mode / Local Sandbox deposits & GST invoices.
