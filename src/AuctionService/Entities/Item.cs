using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AuctionService.Entities;

[Table("Items")]
public class Item
{
    [MaxLength(36)]
    public string Id { get; set; } = Guid.NewGuid().ToString();
    [MaxLength(100)]
    public required string Make { get; set; }
    [MaxLength(100)]
    public required string Model { get; set; }
    [MaxLength(120)]
    public string Variant { get; set; } = "";
    [MaxLength(100)]
    public required string Color { get; set; }
    [MaxLength(4000)]
    public required string Description { get; set; }

    public int Year { get; set; }
    public int Mileage { get; set; }

    [MaxLength(500)]
    public required string ImageUrl { get; set; }
    public string ImageUrlsJson { get; set; } = "[]";
    public bool Has360View { get; set; }
    public string PanoramaImagesJson { get; set; } = "[]";
    public string DocumentsJson { get; set; } = "[]";

    // Technical Specifications
    [MaxLength(120)]
    public string EngineCapacity { get; set; } = "2,998 cc TwinPower Turbo";
    public int Horsepower { get; set; } = 340;
    [MaxLength(60)]
    public string Torque { get; set; } = "500 Nm";
    public int TopSpeedKmh { get; set; } = 250;
    [MaxLength(30)]
    public string AccelerationZeroToHundred { get; set; } = "4.6s";
    [MaxLength(40)]
    public string FuelType { get; set; } = "Petrol";
    [MaxLength(40)]
    public string Transmission { get; set; } = "Automatic";
    [MaxLength(30)]
    public string Drivetrain { get; set; } = "RWD";
    [MaxLength(40)]
    public string BodyType { get; set; } = "Coupe";

    // Indian Market Provenance & Inspection
    [MaxLength(80)]
    public string City { get; set; } = "Mumbai";
    [MaxLength(80)]
    public string State { get; set; } = "Maharashtra";
    [MaxLength(30)]
    public string RegistrationNumber { get; set; } = "MH-01-XX-0001";
    public int RegistrationYear { get; set; }
    [MaxLength(40)]
    public string OwnershipCount { get; set; } = "1st Owner";
    [MaxLength(40)]
    public string ConditionGrade { get; set; } = "Excellent (A)";
    public int InspectionScore { get; set; } = 92;
    [MaxLength(1000)]
    public string InspectionSummary { get; set; } = "Multi-point mechanical, paint thickness, and OBD diagnostic inspection completed.";
    public string InspectionReportJson { get; set; } = "[]";

    // Navigation property
    public Auction? Auction { get; set; } = null;
}
