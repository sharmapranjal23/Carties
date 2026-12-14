using System.ComponentModel.DataAnnotations;

namespace AuctionService.Entities;

public class Auction
{
    [MaxLength(36)]
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public int ReservePrice { get; set; } = 0;
    public int MinBidIncrement { get; set; } = 10000;
    [MaxLength(100)]
    public required string Seller { get; set; }
    [MaxLength(100)]
    public string? Winner { get; set; }
    public int? SoldAmount { get; set; }
    public int? CurrentHighBid { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? StartsAt { get; set; }
    public DateTime AuctionEnd { get; set; }
    public int ExtensionCount { get; set; }
    public Status Status { get; set; } = Status.Live;
    [MaxLength(30)]
    public string ApprovalStatus { get; set; } = "Approved";
    [MaxLength(500)]
    public string? ModerationNotes { get; set; }
    public bool IsFeatured { get; set; }
    public bool IsDemoListing { get; set; }
    public int ViewCount { get; set; }
    public required Item Item { get; set; }

    public bool HasReservePrice() => ReservePrice > 0;
}
