namespace Contracts;

public class OutbidAlert
{
    public required string AuctionId { get; set; }
    public required string VehicleTitle { get; set; }
    public required string OutbidUser { get; set; }
    public int NewHighBid { get; set; }
    public required string NewHighBidder { get; set; }
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
}
