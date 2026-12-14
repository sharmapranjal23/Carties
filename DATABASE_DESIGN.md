# DATABASE_DESIGN.md — APEXBID Data Model & Persistence

Each microservice owns its isolated database schema (`auctions`, `bids`, `identity`, `notifications`, `search_items`).

## 1. AuctionService (`auctions`)

- **`Auctions`**: `Id` (PK, 36), `ReservePrice`, `MinBidIncrement`, `Seller` (indexed), `Winner`, `SoldAmount`, `CurrentHighBid`, `CreatedAt`, `UpdatedAt` (indexed), `StartsAt`, `AuctionEnd` (indexed), `ExtensionCount`, `Status` (indexed: `Live`, `Finished`, `ReserveNotMet`, `Upcoming`, `Paused`), `ApprovalStatus` (indexed), `ModerationNotes`, `IsFeatured`, `IsDemoListing`, `ViewCount`.
- **`Items`** (1:1 shared PK/FK with `Auctions`): `Id`, `Make` (indexed), `Model`, `Variant`, `Color`, `Description`, `Year`, `Mileage`, `ImageUrl`, `ImageUrlsJson`, `Has360View`, `PanoramaImagesJson`, `DocumentsJson`, `EngineCapacity`, `Horsepower`, `Torque`, `TopSpeedKmh`, `AccelerationZeroToHundred`, `FuelType` (indexed), `Transmission` (indexed), `Drivetrain`, `BodyType`, `City` (indexed), `State`, `RegistrationNumber`, `RegistrationYear`, `OwnershipCount`, `ConditionGrade`, `InspectionScore`, `InspectionSummary`, `InspectionReportJson`.
- **`WatchlistItems`**: `Id`, `Username`, `AuctionId`, `AddedAt` — Unique index `(Username, AuctionId)`.
- **`RecentlyViewedItems`**: `Id`, `Username`, `AuctionId`, `ViewedAt` — Unique index `(Username, AuctionId)`.
- **`PaymentRecords`**: `Id`, `AuctionId`, `Username`, `PaymentType` (`SecurityDeposit` | `FinalSettlement`), `AmountInr`, `PlatformFeeInr`, `GstInr`, `Currency`, `Status`, `Provider`, `RazorpayOrderId`, `RazorpayPaymentId`, `InvoiceNumber`, `CreatedAt`, `PaidAt`.
- **`AuctionReports`**: `Id`, `AuctionId`, `ReportedBy`, `Reason`, `Details`, `Status`, `CreatedAt`, `ReviewedBy`, `ReviewedAt`.
- **`AuditLogs`**: `Id`, `Actor`, `Action`, `EntityType`, `EntityId`, `Details`, `Timestamp` (indexed).

## 2. BidService (`bids`)

- **`auctions`** (read/concurrency model): `id` (PK), `auctionend`, `startsat`, `seller`, `reserveprice`, `minbidincrement`, `extensioncount`, `finished`.
- **`bids`**: `id` (PK), `auctionid` (indexed), `bidder`, `bidtime`, `amount`, `bidstatus`, `idempotencykey`, `isproxybid`, `suspiciousreason`. Unique partial index on `(auctionid, idempotencykey)`.
- **`proxy_bids`**: `id` (PK), `auctionid`, `bidder`, `maxamount`, `active`, `createdat`, `updatedat`. Unique index on `(auctionid, bidder)`.

## 3. IdentityService (`identity`)

- Standard ASP.NET Core Identity tables (`AspNetUsers`, `AspNetRoles`, `AspNetUserRoles`, `AspNetUserClaims`) extended on `ApplicationUser` with `FullName`, `City`, `Phone`, `SellerVerified`, `IsSuspended`, `CreatedAt`.

## 4. NotificationService (`notifications`)

- **`notifications`**: `id` (PK), `recipient`, `title`, `message`, `type`, `auction_id`, `is_read`, `created_at`.
- **`email_logs`**: `id` (PK), `recipient_username`, `subject`, `body`, `status`, `sent_at`.

## 5. SearchService (`items`)

- Meilisearch `items` index (Docker/Prod) or SQLite `search_items` document table (`LocalDev`) synchronized via events and startup HTTP catch-up from `AuctionService`.
