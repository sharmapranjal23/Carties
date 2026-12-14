namespace Contracts;

public class AuctionCreated
{
    public required string Id { get; set; }
    public int ReservePrice { get; set; }
    public required string Seller { get; set; }
    public string? Winner { get; set; }
    public int? SoldAmount { get; set; }
    public int? CurrentHighBid { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime AuctionEnd { get; set; }
    public DateTime? StartsAt { get; set; }
    public required string Status { get; set; }
    public required string Make { get; set; }
    public required string Model { get; set; }
    public string? Variant { get; set; }
    public required string Color { get; set; }
    public required string Description { get; set; }
    public int Year { get; set; }
    public int Mileage { get; set; }
    public required string ImageUrl { get; set; }
    public string? FuelType { get; set; }
    public string? Transmission { get; set; }
    public string? BodyType { get; set; }
    public string? City { get; set; }
    public string? State { get; set; }
    public string? ConditionGrade { get; set; }
    public int Horsepower { get; set; }
    public string? EngineCapacity { get; set; }
    public int MinBidIncrement { get; set; } = 10000;
    public bool IsFeatured { get; set; }
    public bool IsDemoListing { get; set; }
    public string ApprovalStatus { get; set; } = "Approved";
}
