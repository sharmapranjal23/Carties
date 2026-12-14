using System.ComponentModel.DataAnnotations;

namespace AuctionService.DTOs;

public class CreateAuctionDto
{
    [Required] public string Make { get; set; } = "";
    [Required] public string Model { get; set; } = "";
    public string Variant { get; set; } = "";
    public int Year { get; set; }
    [Required] public string Color { get; set; } = "";
    public int Mileage { get; set; }
    [Required] public string ImageUrl { get; set; } = "";
    public string ImageUrlsJson { get; set; } = "[]";
    public bool Has360View { get; set; }
    public string PanoramaImagesJson { get; set; } = "[]";
    public string DocumentsJson { get; set; } = "[]";
    [Required] public string Description { get; set; } = "";
    public int? ReservePrice { get; set; }
    public int? MinBidIncrement { get; set; }
    public DateTime? StartsAt { get; set; }
    public DateTime AuctionEnd { get; set; }

    public string EngineCapacity { get; set; } = "2,998 cc";
    public int Horsepower { get; set; } = 300;
    public string Torque { get; set; } = "450 Nm";
    public int TopSpeedKmh { get; set; } = 250;
    public string AccelerationZeroToHundred { get; set; } = "4.8s";
    public string FuelType { get; set; } = "Petrol";
    public string Transmission { get; set; } = "Automatic";
    public string Drivetrain { get; set; } = "RWD";
    public string BodyType { get; set; } = "Coupe";
    public string City { get; set; } = "Mumbai";
    public string State { get; set; } = "Maharashtra";
    public string RegistrationNumber { get; set; } = "MH-01-XX-9001";
    public int? RegistrationYear { get; set; }
    public string OwnershipCount { get; set; } = "1st Owner";
    public string ConditionGrade { get; set; } = "Excellent (A)";
    public int InspectionScore { get; set; } = 90;
    public string InspectionSummary { get; set; } = "Seller-submitted mechanical declaration.";
    public string InspectionReportJson { get; set; } = "[]";
}
