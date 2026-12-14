using System.Collections.Concurrent;
using System.Data;
using BidService.DTOs;
using BidService.Models;
using Dapper;
using Mapster;

namespace BidService.Data;

public class BidRepository(BidDbContext dbContext) : IBidRepository
{
    private static readonly ConcurrentDictionary<string, SemaphoreSlim> AuctionLocks = new();

    private static SemaphoreSlim GetLock(string auctionId) =>
        AuctionLocks.GetOrAdd(auctionId, _ => new SemaphoreSlim(1, 1));

    public async Task<Auction?> GetAuctionAsync(string auctionId)
    {
        using var conn = dbContext.CreateConnection();
        return await conn.QuerySingleOrDefaultAsync<Auction>(
            "select * from auctions where id = @auctionId", new { auctionId }
        );
    }

    public async Task<Bid?> GetHighestBidAsync(string auctionId)
    {
        using var conn = dbContext.CreateConnection();
        return await conn.QuerySingleOrDefaultAsync<Bid>(
            """
            select * from bids
            where auctionid = @auctionId and bidstatus in (@Accepted, @AcceptedBelowReserve)
            order by amount desc, bidtime asc
            limit 1
            """, new
            {
                auctionId,
                Accepted = (int)BidStatus.Accepted,
                AcceptedBelowReserve = (int)BidStatus.AcceptedBelowReserve
            }
        );
    }

    public async Task<BidDto> InsertBidAsync(Bid bid)
    {
        using var conn = dbContext.CreateConnection();
        await InsertBidInternalAsync(conn, null, bid);
        return bid.Adapt<BidDto>();
    }

    public async Task<IEnumerable<BidDto>> GetBidsForAuctionAsync(string auctionId)
    {
        using var conn = dbContext.CreateConnection();
        var bids = await conn.QueryAsync<Bid>(
            """
            select * from bids
            where auctionid = @auctionId
            order by bidtime desc, amount desc
            """, new { auctionId }
        );
        return bids.Adapt<IEnumerable<BidDto>>();
    }

    public async Task<IEnumerable<BidDto>> GetBidsByUserAsync(string username)
    {
        using var conn = dbContext.CreateConnection();
        var bids = await conn.QueryAsync<Bid>(
            """
            select * from bids
            where bidder = @username
            order by bidtime desc
            """, new { username }
        );
        return bids.Adapt<IEnumerable<BidDto>>();
    }

    public async Task<IEnumerable<BidDto>> GetSuspiciousBidsAsync()
    {
        using var conn = dbContext.CreateConnection();
        var bids = await conn.QueryAsync<Bid>(
            """
            select * from bids
            where suspiciousreason is not null
            order by bidtime desc
            limit 100
            """
        );
        return bids.Adapt<IEnumerable<BidDto>>();
    }

    public async Task<Auction> CreateAuctionAsync(Auction auction)
    {
        using var conn = dbContext.CreateConnection();
        await conn.ExecuteAsync(
            """
            insert into auctions (id, auctionend, startsat, seller, reserveprice, minbidincrement, extensioncount, finished)
            values (@Id, @AuctionEnd, @StartsAt, @Seller, @ReservePrice, @MinBidIncrement, @ExtensionCount, @Finished)
            on conflict(id) do nothing
            """, auction
        );
        return auction;
    }

    public async Task MarkAuctionFinishedAsync(string auctionId)
    {
        using var conn = dbContext.CreateConnection();
        await conn.ExecuteAsync(
            "update auctions set finished = @Finished where id = @auctionId",
            new { auctionId, Finished = dbContext.IsSqlite ? 1 : (object)true }
        );
    }

    public async Task<Bid?> GetWinningBidAsync(string auctionId)
    {
        using var conn = dbContext.CreateConnection();
        return await conn.QuerySingleOrDefaultAsync<Bid>(
            """
            select * from bids
            where auctionid = @auctionId and bidstatus = @Accepted
            order by amount desc, bidtime asc
            limit 1
            """, new
            {
                auctionId,
                Accepted = (int)BidStatus.Accepted
            }
        );
    }

    public async Task<List<Auction>> GetExpiredUnfinishedAuctionsAsync(DateTime utcNow)
    {
        using var conn = dbContext.CreateConnection();
        var rows = await conn.QueryAsync<Auction>(
            """
            select * from auctions
            where finished = @NotFinished and auctionend <= @utcNow
            """,
            new
            {
                NotFinished = dbContext.IsSqlite ? 0 : (object)false,
                utcNow = dbContext.IsSqlite ? utcNow.ToString("o") : (object)utcNow
            }
        );
        return rows.ToList();
    }

    public async Task<ProxyBid?> GetUserProxyBidAsync(string auctionId, string bidder)
    {
        using var conn = dbContext.CreateConnection();
        return await conn.QuerySingleOrDefaultAsync<ProxyBid>(
            "select * from proxy_bids where auctionid = @auctionId and bidder = @bidder and active = @Active",
            new { auctionId, bidder, Active = dbContext.IsSqlite ? 1 : (object)true }
        );
    }

    public async Task<BidSubmissionOutcome> PlaceBidAtomicAsync(
        Auction auctionSnapshot,
        string bidder,
        int amount,
        string? idempotencyKey,
        bool isProxyCeilingRequest = false)
    {
        var gate = GetLock(auctionSnapshot.Id);
        await gate.WaitAsync();
        try
        {
            using var conn = dbContext.CreateConnection();
            using var tx = conn.BeginTransaction(IsolationLevel.Serializable);

            var auction = await conn.QuerySingleOrDefaultAsync<Auction>(
                "select * from auctions where id = @Id", new { auctionSnapshot.Id }, tx);

            if (auction == null)
            {
                await conn.ExecuteAsync(
                    """
                    insert into auctions (id, auctionend, startsat, seller, reserveprice, minbidincrement, extensioncount, finished)
                    values (@Id, @AuctionEnd, @StartsAt, @Seller, @ReservePrice, @MinBidIncrement, @ExtensionCount, @Finished)
                    """, auctionSnapshot, tx);
                auction = auctionSnapshot;
            }

            if (!string.IsNullOrWhiteSpace(idempotencyKey))
            {
                var existing = await conn.QuerySingleOrDefaultAsync<Bid>(
                    "select * from bids where auctionid = @AuctionId and idempotencykey = @idempotencyKey",
                    new { AuctionId = auction.Id, idempotencyKey }, tx);
                if (existing != null)
                {
                    tx.Commit();
                    return new BidSubmissionOutcome(false, null, existing.Adapt<BidDto>(), [], auction, false, 0, null, null, null);
                }
            }

            if (auction.Seller == bidder)
            {
                tx.Rollback();
                return new BidSubmissionOutcome(true, "You cannot bid on your own item", null, [], null, false, 0, null, null, null);
            }

            var now = DateTime.UtcNow;
            if (auction.StartsAt.HasValue && auction.StartsAt.Value > now)
            {
                tx.Rollback();
                return new BidSubmissionOutcome(true, "This auction has not started yet", null, [], null, false, 0, null, null, null);
            }

            var currentHighBid = await conn.QuerySingleOrDefaultAsync<Bid>(
                """
                select * from bids
                where auctionid = @AuctionId and bidstatus in (@Accepted, @AcceptedBelowReserve)
                order by amount desc, bidtime asc
                limit 1
                """,
                new
                {
                    AuctionId = auction.Id,
                    Accepted = (int)BidStatus.Accepted,
                    AcceptedBelowReserve = (int)BidStatus.AcceptedBelowReserve
                }, tx);

            int minIncrement = Math.Max(10000, auction.MinBidIncrement);
            int minimumNext = currentHighBid != null ? currentHighBid.Amount + minIncrement : 10000;

            if (auction.AuctionEnd < now || auction.Finished)
            {
                var finishedBid = new Bid
                {
                    AuctionId = auction.Id,
                    Bidder = bidder,
                    BidTime = now,
                    Amount = amount,
                    BidStatus = BidStatus.Finished,
                    IdempotencyKey = idempotencyKey
                };
                await InsertBidInternalAsync(conn, tx, finishedBid);
                tx.Commit();
                return new BidSubmissionOutcome(false, null, finishedBid.Adapt<BidDto>(), [finishedBid.Adapt<BidDto>()], auction, false, 0, null, null, null);
            }

            if (currentHighBid != null && amount <= currentHighBid.Amount)
            {
                var lowBid = new Bid
                {
                    AuctionId = auction.Id,
                    Bidder = bidder,
                    BidTime = now,
                    Amount = amount,
                    BidStatus = BidStatus.TooLow,
                    IdempotencyKey = idempotencyKey
                };
                await InsertBidInternalAsync(conn, tx, lowBid);
                tx.Commit();
                return new BidSubmissionOutcome(false, null, lowBid.Adapt<BidDto>(), [lowBid.Adapt<BidDto>()], auction, false, 0, null, null, null);
            }

            if (currentHighBid != null && amount < minimumNext)
            {
                tx.Rollback();
                return new BidSubmissionOutcome(true, $"Minimum next bid is INR {minimumNext:N0} (increment INR {minIncrement:N0})", null, [], null, false, 0, null, null, null);
            }

            string? suspiciousReason = null;
            var recentThreshold = now.AddSeconds(-30);
            var recentCount = await conn.ExecuteScalarAsync<int>(
                "select count(*) from bids where auctionid = @AuctionId and bidder = @bidder and bidtime >= @recentThreshold",
                new
                {
                    AuctionId = auction.Id,
                    bidder,
                    recentThreshold = dbContext.IsSqlite ? recentThreshold.ToString("o") : (object)recentThreshold
                }, tx);
            if (recentCount >= 5)
            {
                suspiciousReason = "High-frequency bidding (>5 bids in 30s)";
            }
            else if (auction.ReservePrice > 0 && amount > auction.ReservePrice * 3L)
            {
                suspiciousReason = "Anomalous jump (>3x reserve price)";
            }

            var generatedBids = new List<Bid>();
            string? outbidUser = null;
            int? outbidNewAmount = null;
            string? outbidNewWinner = null;

            if (isProxyCeilingRequest)
            {
                var existingProxy = await conn.QuerySingleOrDefaultAsync<ProxyBid>(
                    "select * from proxy_bids where auctionid = @AuctionId and bidder = @bidder",
                    new { AuctionId = auction.Id, bidder }, tx);

                if (existingProxy == null)
                {
                    await conn.ExecuteAsync(
                        """
                        insert into proxy_bids (id, auctionid, bidder, maxamount, active, createdat, updatedat)
                        values (@Id, @AuctionId, @Bidder, @MaxAmount, @Active, @CreatedAt, @UpdatedAt)
                        """,
                        new
                        {
                            Id = Guid.NewGuid().ToString(),
                            AuctionId = auction.Id,
                            Bidder = bidder,
                            MaxAmount = amount,
                            Active = dbContext.IsSqlite ? 1 : (object)true,
                            CreatedAt = dbContext.IsSqlite ? now.ToString("o") : (object)now,
                            UpdatedAt = dbContext.IsSqlite ? now.ToString("o") : (object)now
                        }, tx);
                }
                else
                {
                    await conn.ExecuteAsync(
                        "update proxy_bids set maxamount = @MaxAmount, active = @Active, updatedat = @UpdatedAt where id = @Id",
                        new
                        {
                            existingProxy.Id,
                            MaxAmount = amount,
                            Active = dbContext.IsSqlite ? 1 : (object)true,
                            UpdatedAt = dbContext.IsSqlite ? now.ToString("o") : (object)now
                        }, tx);
                }
            }

            var activeProxies = (await conn.QueryAsync<ProxyBid>(
                "select * from proxy_bids where auctionid = @AuctionId and active = @Active order by maxamount desc, createdat asc",
                new { AuctionId = auction.Id, Active = dbContext.IsSqlite ? 1 : (object)true }, tx)).ToList();

            if (isProxyCeilingRequest)
            {
                var competingProxy = activeProxies.FirstOrDefault(p => p.Bidder != bidder);
                if (competingProxy == null)
                {
                    int target = currentHighBid?.Bidder == bidder
                        ? currentHighBid.Amount
                        : Math.Min(amount, currentHighBid != null ? currentHighBid.Amount + minIncrement : Math.Max(minIncrement, auction.ReservePrice > 0 ? Math.Min(amount, auction.ReservePrice) : minIncrement));

                    if (currentHighBid == null || target > currentHighBid.Amount)
                    {
                        var autoBid = CreateBidEntity(auction, bidder, target, idempotencyKey, true, suspiciousReason, now);
                        await InsertBidInternalAsync(conn, tx, autoBid);
                        generatedBids.Add(autoBid);
                        if (currentHighBid != null && currentHighBid.Bidder != bidder)
                        {
                            outbidUser = currentHighBid.Bidder;
                            outbidNewAmount = autoBid.Amount;
                            outbidNewWinner = bidder;
                        }
                    }
                }
                else if (amount > competingProxy.MaxAmount)
                {
                    int winningAmount = Math.Min(amount, Math.Max(minimumNext, competingProxy.MaxAmount + minIncrement));
                    var autoBid = CreateBidEntity(auction, bidder, winningAmount, idempotencyKey, true, suspiciousReason, now);
                    await InsertBidInternalAsync(conn, tx, autoBid);
                    generatedBids.Add(autoBid);
                    outbidUser = competingProxy.Bidder;
                    outbidNewAmount = autoBid.Amount;
                    outbidNewWinner = bidder;
                }
                else
                {
                    var challengerBid = CreateBidEntity(auction, bidder, amount, idempotencyKey, true, suspiciousReason, now);
                    await InsertBidInternalAsync(conn, tx, challengerBid);
                    generatedBids.Add(challengerBid);

                    int defendAmount = Math.Min(competingProxy.MaxAmount, amount + minIncrement);
                    if (defendAmount > amount)
                    {
                        var defendBid = CreateBidEntity(auction, competingProxy.Bidder, defendAmount, null, true, null, now.AddMilliseconds(5));
                        await InsertBidInternalAsync(conn, tx, defendBid);
                        generatedBids.Add(defendBid);
                        outbidUser = bidder;
                        outbidNewAmount = defendBid.Amount;
                        outbidNewWinner = competingProxy.Bidder;
                    }
                }
            }
            else
            {
                var manualBid = CreateBidEntity(auction, bidder, amount, idempotencyKey, false, suspiciousReason, now);
                await InsertBidInternalAsync(conn, tx, manualBid);
                generatedBids.Add(manualBid);

                if (currentHighBid != null && currentHighBid.Bidder != bidder)
                {
                    outbidUser = currentHighBid.Bidder;
                    outbidNewAmount = manualBid.Amount;
                    outbidNewWinner = bidder;
                }

                var topProxy = activeProxies.FirstOrDefault(p => p.Bidder != bidder && p.MaxAmount >= amount + minIncrement);
                if (topProxy != null)
                {
                    int counterAmount = Math.Min(topProxy.MaxAmount, amount + minIncrement);
                    var autoCounter = CreateBidEntity(auction, topProxy.Bidder, counterAmount, null, true, null, now.AddMilliseconds(10));
                    await InsertBidInternalAsync(conn, tx, autoCounter);
                    generatedBids.Add(autoCounter);
                    outbidUser = bidder;
                    outbidNewAmount = autoCounter.Amount;
                    outbidNewWinner = topProxy.Bidder;
                }
            }

            bool wasExtended = false;
            int extendedSeconds = 0;
            var acceptedFinal = generatedBids.LastOrDefault(b => b.BidStatus is BidStatus.Accepted or BidStatus.AcceptedBelowReserve);
            if (acceptedFinal != null && (auction.AuctionEnd - now).TotalSeconds <= 120 && auction.ExtensionCount < 10)
            {
                extendedSeconds = 120;
                auction.AuctionEnd = auction.AuctionEnd.AddSeconds(extendedSeconds);
                auction.ExtensionCount += 1;
                wasExtended = true;

                await conn.ExecuteAsync(
                    "update auctions set auctionend = @AuctionEnd, extensioncount = @ExtensionCount where id = @Id",
                    new
                    {
                        auction.Id,
                        AuctionEnd = dbContext.IsSqlite ? auction.AuctionEnd.ToString("o") : (object)auction.AuctionEnd,
                        auction.ExtensionCount
                    }, tx);
            }

            tx.Commit();

            var dtos = generatedBids.Select(b => b.Adapt<BidDto>()).ToList();
            return new BidSubmissionOutcome(
                false,
                null,
                dtos.LastOrDefault(),
                dtos,
                auction,
                wasExtended,
                extendedSeconds,
                outbidUser,
                outbidNewAmount,
                outbidNewWinner);
        }
        finally
        {
            gate.Release();
        }
    }

    private static Bid CreateBidEntity(
        Auction auction,
        string bidder,
        int amount,
        string? idempotencyKey,
        bool isProxy,
        string? suspiciousReason,
        DateTime timestamp)
    {
        return new Bid
        {
            AuctionId = auction.Id,
            Bidder = bidder,
            BidTime = timestamp,
            Amount = amount,
            IdempotencyKey = idempotencyKey,
            IsProxyBid = isProxy,
            SuspiciousReason = suspiciousReason,
            BidStatus = amount >= auction.ReservePrice
                ? BidStatus.Accepted
                : BidStatus.AcceptedBelowReserve
        };
    }

    private async Task InsertBidInternalAsync(IDbConnection conn, IDbTransaction? tx, Bid bid)
    {
        await conn.ExecuteAsync(
            """
            insert into bids (id, auctionid, bidder, bidtime, amount, bidstatus, idempotencykey, isproxybid, suspiciousreason)
            values (@Id, @AuctionId, @Bidder, @BidTime, @Amount, @BidStatus, @IdempotencyKey, @IsProxyBid, @SuspiciousReason)
            """,
            new
            {
                bid.Id,
                bid.AuctionId,
                bid.Bidder,
                BidTime = dbContext.IsSqlite ? bid.BidTime.ToString("o") : (object)bid.BidTime,
                bid.Amount,
                BidStatus = (int)bid.BidStatus,
                bid.IdempotencyKey,
                IsProxyBid = dbContext.IsSqlite ? (bid.IsProxyBid ? 1 : 0) : (object)bid.IsProxyBid,
                bid.SuspiciousReason
            }, tx);
    }
}
