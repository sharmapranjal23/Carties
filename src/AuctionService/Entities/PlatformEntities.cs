using System.ComponentModel.DataAnnotations;

namespace AuctionService.Entities;

public class WatchlistItem
{
    [MaxLength(36)]
    public string Id { get; set; } = Guid.NewGuid().ToString();
    [MaxLength(100)]
    public required string Username { get; set; }
    [MaxLength(36)]
    public required string AuctionId { get; set; }
    public DateTime AddedAt { get; set; } = DateTime.UtcNow;
}

public class RecentlyViewedItem
{
    [MaxLength(36)]
    public string Id { get; set; } = Guid.NewGuid().ToString();
    [MaxLength(100)]
    public required string Username { get; set; }
    [MaxLength(36)]
    public required string AuctionId { get; set; }
    public DateTime ViewedAt { get; set; } = DateTime.UtcNow;
}

public class PaymentRecord
{
    [MaxLength(36)]
    public string Id { get; set; } = Guid.NewGuid().ToString();
    [MaxLength(36)]
    public required string AuctionId { get; set; }
    [MaxLength(100)]
    public required string Username { get; set; }
    [MaxLength(40)]
    public string PaymentType { get; set; } = "SecurityDeposit"; // SecurityDeposit | FinalSettlement
    public long AmountInr { get; set; }
    public long PlatformFeeInr { get; set; }
    public long GstInr { get; set; }
    [MaxLength(20)]
    public string Currency { get; set; } = "INR";
    [MaxLength(30)]
    public string Status { get; set; } = "Created"; // Created | Paid | Refunded | Failed
    [MaxLength(40)]
    public string Provider { get; set; } = "LocalSimulation"; // RazorpayTest | LocalSimulation
    [MaxLength(120)]
    public string? RazorpayOrderId { get; set; }
    [MaxLength(120)]
    public string? RazorpayPaymentId { get; set; }
    [MaxLength(120)]
    public string? InvoiceNumber { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? PaidAt { get; set; }
}

public class AuctionReport
{
    [MaxLength(36)]
    public string Id { get; set; } = Guid.NewGuid().ToString();
    [MaxLength(36)]
    public required string AuctionId { get; set; }
    [MaxLength(100)]
    public required string ReportedBy { get; set; }
    [MaxLength(120)]
    public required string Reason { get; set; }
    [MaxLength(1000)]
    public string? Details { get; set; }
    [MaxLength(30)]
    public string Status { get; set; } = "Open"; // Open | Reviewed | Dismissed | ActionTaken
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    [MaxLength(100)]
    public string? ReviewedBy { get; set; }
    public DateTime? ReviewedAt { get; set; }
}

public class AuditLogEntry
{
    [MaxLength(36)]
    public string Id { get; set; } = Guid.NewGuid().ToString();
    [MaxLength(100)]
    public required string Actor { get; set; }
    [MaxLength(80)]
    public required string Action { get; set; }
    [MaxLength(80)]
    public required string EntityType { get; set; }
    [MaxLength(64)]
    public required string EntityId { get; set; }
    [MaxLength(1000)]
    public string? Details { get; set; }
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
}
