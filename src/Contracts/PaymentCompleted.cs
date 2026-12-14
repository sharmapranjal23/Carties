namespace Contracts;

public class PaymentCompleted
{
    public required string PaymentId { get; set; }
    public required string AuctionId { get; set; }
    public required string Username { get; set; }
    public required string PaymentType { get; set; }
    public long AmountInr { get; set; }
    public required string Status { get; set; }
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
}
