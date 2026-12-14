namespace Contracts;

public class AuctionExtended
{
    public required string AuctionId { get; set; }
    public DateTime NewAuctionEnd { get; set; }
    public int ExtendedBySeconds { get; set; }
    public int ExtensionCount { get; set; }
    public string Reason { get; set; } = "Anti-sniping protection triggered";
}
