namespace AuctionService.DTOs;

public class UpdateAuctionDto
{
    public string? Make { get; set; }
    public string? Model { get; set; }
    public string? Variant { get; set; }
    public string? Description { get; set; }
    public int? Year { get; set; }
    public string? Color { get; set; }
    public int? Mileage { get; set; }
    public string? ImageUrl { get; set; }
    public string? ImageUrlsJson { get; set; }
    public string? FuelType { get; set; }
    public string? Transmission { get; set; }
    public string? City { get; set; }
    public string? State { get; set; }
    public string? ConditionGrade { get; set; }
    public string? EngineCapacity { get; set; }
    public int? Horsepower { get; set; }
    public string? Torque { get; set; }
}
