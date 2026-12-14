ALTER TABLE auctions ADD COLUMN IF NOT EXISTS startsat timestamptz NULL;
ALTER TABLE auctions ADD COLUMN IF NOT EXISTS minbidincrement integer NOT NULL DEFAULT 10000;
ALTER TABLE auctions ADD COLUMN IF NOT EXISTS extensioncount integer NOT NULL DEFAULT 0;

ALTER TABLE bids ADD COLUMN IF NOT EXISTS idempotencykey text NULL;
ALTER TABLE bids ADD COLUMN IF NOT EXISTS isproxybid boolean NOT NULL DEFAULT false;
ALTER TABLE bids ADD COLUMN IF NOT EXISTS suspiciousreason text NULL;

CREATE UNIQUE INDEX IF NOT EXISTS ix_bids_auction_idempotency
ON bids (auctionid, idempotencykey)
WHERE idempotencykey IS NOT NULL;

CREATE TABLE IF NOT EXISTS proxy_bids (
    id text PRIMARY KEY,
    auctionid text NOT NULL,
    bidder text NOT NULL,
    maxamount integer NOT NULL,
    active boolean NOT NULL DEFAULT true,
    createdat timestamptz NOT NULL,
    updatedat timestamptz NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS ix_proxy_bids_auction_bidder
ON proxy_bids (auctionid, bidder);
