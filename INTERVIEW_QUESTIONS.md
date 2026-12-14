# INTERVIEW_QUESTIONS.md — Architecture & Engineering Q&A

1. **How did you prevent race conditions during concurrent bidding?**
   - In `BidService` (`BidRepository.PlaceBidAtomicAsync`), bids for a given `auctionId` are serialized via a keyed `SemaphoreSlim` combined with a `Serializable` database transaction (`BEGIN` + `tx.Commit()`). Inside that atomic boundary we check `Idempotency-Key`, validate seller ownership, compute minimum increment, evaluate competing `proxy_bids`, insert generated bids, and apply anti-sniping `AuctionEnd` extensions.

2. **How does anti-sniping work across microservices in real time?**
   - When an accepted bid arrives within the final `120 seconds` of `AuctionEnd` (up to 10 extensions), `BidService` extends `AuctionEnd` by `120s` in its transaction and publishes `AuctionExtended`. `AuctionService` and `SearchService` update their persisted end times, while `NotificationService` pushes `AuctionExtended` over SignalR so `CountdownTimer.tsx` restarts every connected client's clock seamlessly.

3. **Why does `BidService` keep a local `auctions` table and also use gRPC?**
   - Eventual consistency: `BidService` consumes `AuctionCreated` asynchronously so normal bid validation requires zero synchronous cross-service calls. If `BidService` hasn't yet consumed an `AuctionCreated` event (or missed it during restart), `GrpcAuctionClient` queries `AuctionService` over HTTP/2 gRPC (with HTTP fallback) and caches the auction locally.

4. **How did you ensure the platform remains usable on an 8 GB RAM Windows laptop without Docker?**
   - Implemented configuration-driven `LocalDev` providers: EF Core & Dapper switch to SQLite WAL (`local-data/*.db`), `SearchService` swaps `MeilisearchIndexStore` for `SqliteSearchIndexStore`, and `IAuctionEventDispatcher` / `IBidEventDispatcher` relay integration events over authenticated `/internal/events/*` HTTP endpoints directly into the exact same message handler classes.

5. **How is the Razorpay & AI integration designed safely without external credentials?**
   - Both follow graceful degradation: `PaymentsController` signs real Razorpay test orders when `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET` are set, and otherwise creates clearly labelled `LocalSimulation` sandbox orders and GST invoices. `ValuationAndAiService` uses `GEMINI_API_KEY` when configured, and otherwise executes a deterministic inventory query engine over real database listings.

6. **How did you handle React 19 + Next.js 16 auth and security?**
   - `better-auth` handles OIDC Authorization Code + PKCE with Duende IdentityServer server-side (`src/lib/auth.ts`), so API bearer tokens never leak to client JS. `GatewayService` enforces YARP route-level JWT authorization, fixed-window rate limiting on `/bids`, and strict security headers (`X-Frame-Options`, `nosniff`, `Referrer-Policy`).
