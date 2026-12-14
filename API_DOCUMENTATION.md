# API_DOCUMENTATION.md — APEXBID Gateway & Service APIs

Base Gateway URL: `http://localhost:6001` (Direct AuctionService Swagger: `http://localhost:7001/swagger`)

## 1. Auctions, Media, Watchlist & Reports (`AuctionService`)

| Method | Gateway Route | Auth | Description |
|---|---|---|---|
| `GET` | `/auctions` | Anon | List approved auctions (`?date=` incremental sync) |
| `GET` | `/auctions/{id}` | Anon | Get full vehicle & inspection details |
| `GET` | `/auctions/meta/brands` | Anon | Brand counts & live lot counts |
| `POST` | `/auctions/{id}/view` | Anon | Increment view counter & record user view |
| `POST` | `/auctions` | Auth | Create new auction lot (FluentValidation) |
| `PUT` | `/auctions/{id}` | Owner/Admin | Update listing (only when 0 bids) |
| `DELETE` | `/auctions/{id}` | Owner/Admin | Delete listing (0 bids unless Admin) |
| `POST` | `/auctions/uploads` | Auth | Upload JPG/PNG/WEBP/PDF (10 MB max) |
| `GET` | `/watchlist` | Auth | Get user's watchlisted vehicles |
| `GET` | `/watchlist/ids` | Auth | Get user's watchlisted auction IDs |
| `POST` | `/watchlist/{auctionId}` | Auth | Add vehicle to watchlist |
| `DELETE` | `/watchlist/{auctionId}` | Auth | Remove vehicle from watchlist |
| `POST` | `/reports` | Auth | Report a listing for moderation |

## 2. Search (`SearchService`)

| Method | Gateway Route | Auth | Query Parameters |
|---|---|---|---|
| `GET` | `/search` | Anon | `searchTerm`, `make`, `model`, `minPrice`, `maxPrice`, `minYear`, `maxYear`, `fuelType`, `transmission`, `city`, `maxMileage`, `bodyType`, `filterBy` (`live`, `endingSoon`, `upcoming`, `finished`, `featured`), `orderBy` (`endingSoon`, `new`, `make`, `priceAsc`, `priceDesc`, `popular`), `seller`, `winner`, `pageNumber`, `pageSize` |
| `GET` | `/search/{id}` | Anon | Get indexed vehicle summary by ID |

## 3. Real-Time Bidding (`BidService`)

| Method | Gateway Route | Auth | Description |
|---|---|---|---|
| `GET` | `/bids/{auctionId}` | Anon | List bids for an auction (newest first) |
| `POST` | `/bids?auctionId=&amount=` | Auth | Place atomic manual bid (`Idempotency-Key` header supported; anti-sniping 120s extension) |
| `POST` | `/bids/proxy` | Auth | Arm automatic proxy bid ceiling `{ auctionId, maxAmount }` |
| `GET` | `/bids/proxy/{auctionId}` | Auth | Get caller's active proxy ceiling |
| `GET` | `/bids/my-bids` | Auth | Get caller's bid ledger across all lots |
| `GET` | `/bids/suspicious` | Admin | List flagged suspicious bidding events |

## 4. AI Intelligence (`AuctionService`)

| Method | Gateway Route | Auth | Description |
|---|---|---|---|
| `POST` | `/ai/estimate-price` | Anon | Estimate INR min/fair/max range + supporting factors from DB comparables |
| `POST` | `/ai/assistant` | Anon | Query Automotive Concierge (Gemini if `GEMINI_API_KEY` set, else live DB engine) |
| `GET` | `/ai/recommendations` | Optional | Personalized recommendations (`?auctionId=&budgetInr=`) |
| `GET` | `/ai/bid-insights/{auctionId}` | Anon | Comparable auctions & valuation positioning |

## 5. Payments, Dashboard, Notifications, Identity & Admin

| Method | Gateway Route | Auth | Description |
|---|---|---|---|
| `GET` | `/payments` | Auth | Caller's payment history |
| `GET` | `/payments/deposit-status/{auctionId}` | Auth | Check refundable security deposit verification |
| `POST` | `/payments/create-order` | Auth | Create Razorpay test-mode or `LocalSimulation` order |
| `POST` | `/payments/verify` | Auth | Verify payment & issue GST invoice number |
| `GET` | `/payments/{id}/invoice` | Auth | Structured GST invoice data |
| `GET` | `/dashboard/summary` | Auth | User listings, won lots, watchlist, recently viewed, spend |
| `GET` | `/user-notifications` | Auth | User's persistent in-app alerts |
| `GET` | `/user-notifications/emails` | Auth | Simulated email dispatch log |
| `POST` | `/user-notifications/{id}/read` | Auth | Mark alert read |
| `POST` | `/user-notifications/reminders/{auctionId}` | Auth | Schedule lot reminder |
| `GET/PUT` | `/identity-api/profile` | Auth | View/update user profile (`FullName`, `City`, `Phone`) |
| `GET/PUT` | `/identity-api/users` | Admin | List users / verify sellers / suspend accounts |
| `GET` | `/admin/overview` | Admin | Platform KPIs & analytics breakdowns |
| `GET` | `/admin/listings` | Admin | All listings for moderation |
| `PUT` | `/admin/listings/{id}/moderate` | Admin | Approve, reject, or feature a lot |
| `GET/PUT` | `/admin/reports` | Admin | Review & resolve reported listings |
| `GET` | `/admin/audit-logs` | Admin | Immutable action audit trail |
| `GET` | `/admin/export/csv` | Admin | Download CSV export of auction ledger |
