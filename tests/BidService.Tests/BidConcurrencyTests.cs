using BidService.Data;
using BidService.Models;
using Dapper;
using Mapster;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Configuration;

namespace BidService.Tests;

public class BidConcurrencyTests : IDisposable
{
    private readonly string _dbPath;
    private readonly BidDbContext _dbContext;
    private readonly BidRepository _repo;

    public BidConcurrencyTests()
    {
        TypeAdapterConfig.GlobalSettings.Scan(typeof(BidRepository).Assembly);
        _dbPath = Path.Combine(Path.GetTempPath(), $"apexbid_bidtest_{Guid.NewGuid():N}.db");
        var connStr = $"Data Source={_dbPath}";

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["DatabaseProvider"] = "Sqlite",
                ["ConnectionStrings:BidDbConnection"] = connStr
            })
            .Build();

        _dbContext = new BidDbContext(config);
        _repo = new BidRepository(_dbContext);

        using var conn = new SqliteConnection(connStr);
        conn.Open();
        conn.Execute("""
            PRAGMA journal_mode = WAL;
            CREATE TABLE IF NOT EXISTS auctions (
                id TEXT PRIMARY KEY,
                auctionend TEXT NOT NULL,
                startsat TEXT NULL,
                seller TEXT NOT NULL,
                reserveprice INTEGER NOT NULL,
                minbidincrement INTEGER NOT NULL DEFAULT 10000,
                extensioncount INTEGER NOT NULL DEFAULT 0,
                finished INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS bids (
                id TEXT PRIMARY KEY,
                auctionid TEXT NOT NULL,
                bidder TEXT NOT NULL,
                bidtime TEXT NOT NULL,
                amount INTEGER NOT NULL,
                bidstatus INTEGER NOT NULL,
                idempotencykey TEXT NULL,
                isproxybid INTEGER NOT NULL DEFAULT 0,
                suspiciousreason TEXT NULL
            );
            CREATE UNIQUE INDEX IF NOT EXISTS ix_bids_auction_idempotency
                ON bids (auctionid, idempotencykey) WHERE idempotencykey IS NOT NULL;
            CREATE TABLE IF NOT EXISTS proxy_bids (
                id TEXT PRIMARY KEY,
                auctionid TEXT NOT NULL,
                bidder TEXT NOT NULL,
                maxamount INTEGER NOT NULL,
                active INTEGER NOT NULL DEFAULT 1,
                createdat TEXT NOT NULL,
                updatedat TEXT NOT NULL
            );
            """);
    }

    public void Dispose()
    {
        try { if (File.Exists(_dbPath)) File.Delete(_dbPath); } catch { }
    }

    private static Auction BuildLiveAuction(string id, int reserve = 1_000_000, int secondsRemaining = 3600) => new()
    {
        Id = id,
        Seller = "alice",
        ReservePrice = reserve,
        MinBidIncrement = 25_000,
        AuctionEnd = DateTime.UtcNow.AddSeconds(secondsRemaining)
    };

    [Fact]
    public async Task PlaceBid_SellerCannotBidOnOwnAuction()
    {
        var auction = BuildLiveAuction("self-bid-test");
        var res = await _repo.PlaceBidAtomicAsync(auction, "alice", 1_200_000, "k1");
        Assert.True(res.Rejected);
        Assert.Contains("own item", res.RejectionReason, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task PlaceBid_EnforcesIdempotencyKey()
    {
        var auction = BuildLiveAuction("idem-test");
        var first = await _repo.PlaceBidAtomicAsync(auction, "bob", 1_050_000, "idem-123");
        var second = await _repo.PlaceBidAtomicAsync(auction, "bob", 1_050_000, "idem-123");

        Assert.False(first.Rejected);
        Assert.False(second.Rejected);
        Assert.Equal(first.PrimaryBid!.Id, second.PrimaryBid!.Id);
        var all = await _repo.GetBidsForAuctionAsync(auction.Id);
        Assert.Single(all);
    }

    [Fact]
    public async Task PlaceBid_ConcurrentSubmissions_PreserveConsistentHighestBid()
    {
        var auction = BuildLiveAuction("concurrent-test");
        await _repo.CreateAuctionAsync(auction);

        var amounts = Enumerable.Range(1, 12).Select(i => 1_000_000 + i * 25_000).ToArray();
        var tasks = amounts.Select((amt, idx) =>
            _repo.PlaceBidAtomicAsync(auction, idx % 2 == 0 ? "bob" : "buyer1", amt, $"conc-{idx}"));

        var outcomes = await Task.WhenAll(tasks);
        Assert.All(outcomes, o => Assert.False(o.Rejected));

        var high = await _repo.GetHighestBidAsync(auction.Id);
        Assert.NotNull(high);
        Assert.Equal(amounts.Max(), high!.Amount);
    }

    [Fact]
    public async Task PlaceBid_InFinalTwoMinutes_TriggersAntiSnipingExtension()
    {
        var auction = BuildLiveAuction("antisnipe-test", secondsRemaining: 45);
        var originalEnd = auction.AuctionEnd;

        var res = await _repo.PlaceBidAtomicAsync(auction, "bob", 1_100_000, "snipe-1");
        Assert.False(res.Rejected);
        Assert.True(res.WasExtended);
        Assert.Equal(120, res.ExtendedBySeconds);
        Assert.True(res.UpdatedAuction!.AuctionEnd > originalEnd.AddSeconds(100));
        Assert.Equal(1, res.UpdatedAuction.ExtensionCount);
    }

    [Fact]
    public async Task ProxyBid_AutoCountersCompetingManualBid()
    {
        var auction = BuildLiveAuction("proxy-test", reserve: 1_000_000);

        // buyer1 sets proxy ceiling 1,500,000
        var proxyRes = await _repo.PlaceBidAtomicAsync(auction, "buyer1", 1_500_000, "p1", isProxyCeilingRequest: true);
        Assert.False(proxyRes.Rejected);
        Assert.Equal("buyer1", proxyRes.PrimaryBid!.Bidder);

        // bob bids manually at 1,200,000 -> buyer1 proxy should counter at 1,225,000
        var bobRes = await _repo.PlaceBidAtomicAsync(auction, "bob", 1_200_000, "m1", isProxyCeilingRequest: false);
        Assert.False(bobRes.Rejected);
        Assert.Equal(2, bobRes.GeneratedBids.Count);
        Assert.Equal("buyer1", bobRes.OutbidNewHighBidder);
        Assert.Equal(1_225_000, bobRes.OutbidNewHighBid);
    }
}
