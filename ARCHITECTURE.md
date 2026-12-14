# ARCHITECTURE.md — APEXBID Platform Architecture

## 1. System Topology

APEXBID uses an event-driven microservices architecture fronted by a YARP API Gateway and a Next.js 16 App Router client.

```mermaid
flowchart LR
    Browser["Next.js 16 Web App (:3000)"] -->|"REST + WebSockets (SignalR)"| Gateway["GatewayService YARP (:6001)"]
    Browser -->|"OIDC PKCE Login/Register"| Identity["IdentityService (:5001)"]
    Gateway -->|"/auctions, /watchlist, /payments, /ai, /dashboard, /admin"| Auction["AuctionService (:7001 / gRPC :7777)"]
    Gateway -->|"/search"| Search["SearchService (:7002)"]
    Gateway -->|"/bids"| Bid["BidService (:7003)"]
    Gateway -->|"/notifications, /user-notifications"| Notify["NotificationService (:7004)"]
    Gateway -->|"/identity-api"| Identity
    Bid -->|"gRPC Fallback GetAuction"| Auction
    Auction -.->|"Events (RabbitMQ / HTTP Relay)"| Bid
    Auction -.->|"Events (RabbitMQ / HTTP Relay)"| Search
    Auction -.->|"Events (RabbitMQ / HTTP Relay)"| Notify
    Bid -.->|"BidPlaced, AuctionFinished, AuctionExtended, OutbidAlert"| Auction
    Bid -.->|"Events"| Search
    Bid -.->|"Events"| Notify
```

## 2. Dual-Mode Execution Profiles

| Aspect | Docker / Production (`Development` / `Docker`) | Zero-Docker Lightweight (`LocalDev`) |
|---|---|---|
| **Database** | PostgreSQL 18 (`Npgsql` + EF Core Migrations / DbUp) | SQLite WAL (`local-data/*.db` via `EnsureCreated` / DDL) |
| **Event Bus** | RabbitMQ 4 via WolverineFx + Transactional Outbox | HTTP Event Relay (`/internal/events/*` + `X-Internal-Event-Key`) |
| **Search Engine** | Meilisearch (`MeilisearchIndexStore`) | SQLite JSON Index (`SqliteSearchIndexStore`) |
| **Auction Expiry** | Wolverine Durable Scheduled `CheckAuctionEnded` | `AuctionClosingBackgroundService` (5s sweep) |

## 3. Security Architecture

- **Authentication:** Duende IdentityServer 8 + ASP.NET Core Identity issuing JWTs with `username`, `role` (`Admin`, `Seller`, `Buyer`), `city`, and `seller_verified` claims.
- **Session Layer:** `better-auth` (`genericOAuth` + PKCE) stores OIDC tokens server-side; browser never handles raw bearer tokens for SSR/Server Actions.
- **Gateway Controls:** YARP route-level authorization (`AuthorizationPolicy: "default"`), ASP.NET Core `FixedWindowLimiter` (`bid-limit`: 30 req / 10s, `api-general`: 180 req / min), and security response headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
- **RBAC:** Admin endpoints enforce `[Authorize(Roles = "Admin")]` on backend AND role-checked UI gate in `/admin`.
