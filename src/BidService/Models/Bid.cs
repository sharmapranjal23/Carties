namespace BidService.Models;

public class Bid
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public required string AuctionId { get; set; }
    public required string Bidder { get; set; }
    public DateTime BidTime { get; set; } = DateTime.UtcNow;
    public int Amount { get; set; }
    public BidStatus BidStatus { get; set; }
    public string? IdempotencyKey { get; set; }
    public bool IsProxyBid { get; set; }
    public string? SuspiciousReason { get; set; }
}

public class ProxyBid
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public required string AuctionId { get; set; }
    public required string Bidder { get; set; }
    public int MaxAmount { get; set; }
    public bool Active { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
