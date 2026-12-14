namespace AuctionService.DTOs;

public class AuctionDto
{
    public required string Id { get; set; }
    public int ReservePrice { get; set; }
    public int MinBidIncrement { get; set; }
    public required string Seller { get; set; }
    public string? Winner { get; set; }
    public int? SoldAmount { get; set; }
    public int? CurrentHighBid { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime? StartsAt { get; set; }
    public DateTime AuctionEnd { get; set; }
    public int ExtensionCount { get; set; }
    public required string Status { get; set; }
    public string ApprovalStatus { get; set; } = "Approved";
    public string? ModerationNotes { get; set; }
    public bool IsFeatured { get; set; }
    public bool IsDemoListing { get; set; }
    public int ViewCount { get; set; }

    public required string Make { get; set; }
    public required string Model { get; set; }
    public string Variant { get; set; } = "";
    public required string Color { get; set; }
    public required string Description { get; set; }
    public int Year { get; set; }
    public int Mileage { get; set; }
    public required string ImageUrl { get; set; }
    public string ImageUrlsJson { get; set; } = "[]";
    public bool Has360View { get; set; }
    public string PanoramaImagesJson { get; set; } = "[]";
    public string DocumentsJson { get; set; } = "[]";

    public string EngineCapacity { get; set; } = "";
    public int Horsepower { get; set; }
    public string Torque { get; set; } = "";
    public int TopSpeedKmh { get; set; }
    public string AccelerationZeroToHundred { get; set; } = "";
    public string FuelType { get; set; } = "Petrol";
    public string Transmission { get; set; } = "Automatic";
    public string Drivetrain { get; set; } = "RWD";
    public string BodyType { get; set; } = "Coupe";

    public string City { get; set; } = "Mumbai";
    public string State { get; set; } = "Maharashtra";
    public string RegistrationNumber { get; set; } = "";
    public int RegistrationYear { get; set; }
    public string OwnershipCount { get; set; } = "1st Owner";
    public string ConditionGrade { get; set; } = "Excellent (A)";
    public int InspectionScore { get; set; }
    public string InspectionSummary { get; set; } = "";
    public string InspectionReportJson { get; set; } = "[]";
}
